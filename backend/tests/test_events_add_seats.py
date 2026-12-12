"""Tests for POST /api/events/{id}/add-seats."""
from tests.helpers import create_event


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