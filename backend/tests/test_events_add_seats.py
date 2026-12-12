"""Tests for POST /api/events/{id}/add-seats."""
from tests.helpers import create_event
import pytest
from sqlalchemy import text
from app.models import Event
from app.services.event_service import EventService

def add_seats_url(event_id):
    return f"/api/events/{event_id}/add-seats"

def current_seats(client, headers, event_id):
    """Seats left on an event, read back through the public list endpoint."""
    events = client.get("/api/events", headers=headers).json()
    return next(e["seats_available"] for e in events if e["id"] == event_id)

def test_admin_can_add_seats(client, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)

    response = client.post(add_seats_url(event["id"]), json={"seats": 50}, headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["seats_available"] == 150
    assert current_seats(client, admin_headers, event["id"]) == 150


def test_adding_seats_twice_accumulates(client, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    client.post(add_seats_url(event["id"]), json={"seats": 5}, headers=admin_headers)
    response = client.post(add_seats_url(event["id"]), json={"seats": 7}, headers=admin_headers)
    assert response.json()["seats_available"] == 22


def test_add_seats_to_unknown_event_returns_404(client, admin_headers):
    response = client.post(add_seats_url(9999), json={"seats": 5}, headers=admin_headers)
    assert response.status_code == 404


def test_unknown_event_error_has_a_clear_message(client, admin_headers):
    response = client.post(add_seats_url(9999), json={"seats": 5}, headers=admin_headers)
    assert response.json()["detail"] == "Event not found"


@pytest.mark.parametrize("bad_seats", [0, -5, 1.5, 5.0, "5", True, None, 1_000_001])
def test_add_seats_rejects_invalid_amounts_and_leaves_seats_unchanged(client, admin_headers, bad_seats):
    event = create_event(client, admin_headers, seats_available=100)

    response = client.post(add_seats_url(event["id"]), json={"seats": bad_seats}, headers=admin_headers)

    assert response.status_code == 422
    assert current_seats(client, admin_headers, event["id"]) == 100


def test_add_seats_rejects_missing_field(client, admin_headers):
    event = create_event(client, admin_headers)
    response = client.post(add_seats_url(event["id"]), json={}, headers=admin_headers)
    assert response.status_code == 422


def test_regular_user_cannot_add_seats(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)

    response = client.post(add_seats_url(event["id"]), json={"seats": 5}, headers=auth_headers)

    assert response.status_code == 403
    assert current_seats(client, admin_headers, event["id"]) == 100


def test_anonymous_cannot_add_seats(client, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)

    response = client.post(add_seats_url(event["id"]), json={"seats": 5})

    assert response.status_code == 401
    assert current_seats(client, admin_headers, event["id"]) == 100


def test_authorization_is_checked_before_the_event_lookup(client, auth_headers):
    # A regular user must get 403 even for an unknown event: no information leak.
    response = client.post(add_seats_url(9999), json={"seats": 5}, headers=auth_headers)
    assert response.status_code == 403


def test_add_seats_does_not_overwrite_a_concurrent_change(client, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=100)
    service = EventService(db_session)

    db_session.get(Event, event["id"])  # this "request" has read seats = 100 ...
    db_session.execute(                 # ... then another request changes it to 150
        text("UPDATE events SET seats_available = 150 WHERE id = :id"), {"id": event["id"]}
    )

    updated = service.add_seats(event["id"], 50)

    assert updated.seats_available == 200  # 150 + 50, not a stale 100 + 50