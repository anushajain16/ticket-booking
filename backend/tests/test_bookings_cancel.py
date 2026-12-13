"""Tests for POST /api/bookings/{id}/cancel."""
from tests.helpers import create_event
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select, text
from app.models import Booking, Event, User
from app.services.booking_service import BookingAlreadyCancelled, BookingService

def cancel_url(booking_id):
    return f"/api/bookings/{booking_id}/cancel"


def book(client, headers, event_id, tickets=1):
    response = client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def current_seats(client, headers, event_id):
    """Seats left on an event, read back through the public list endpoint."""
    events = client.get("/api/events", headers=headers).json()
    return next(e["seats_available"] for e in events if e["id"] == event_id)


def test_owner_can_cancel_a_booking(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=3)

    response = client.post(cancel_url(booking["id"]), headers=auth_headers)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == booking["id"]
    assert body["status"] == "cancelled"
    assert body["can_cancel"] is False


def test_cancelling_returns_the_tickets_to_the_event(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=3)
    assert current_seats(client, auth_headers, event["id"]) == 7

    client.post(cancel_url(booking["id"]), headers=auth_headers)

    assert current_seats(client, auth_headers, event["id"]) == 10


def test_cancelled_booking_shows_as_cancelled_in_my_bookings(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers)
    booking = book(client, auth_headers, event["id"])

    client.post(cancel_url(booking["id"]), headers=auth_headers)

    [item] = client.get("/api/bookings/me", headers=auth_headers).json()
    assert item["status"] == "cancelled"
    assert item["can_cancel"] is False


def test_cancelling_an_unknown_booking_returns_404(client, auth_headers):
    response = client.post(cancel_url(9999), headers=auth_headers)
    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"


def test_anonymous_cannot_cancel(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=2)

    response = client.post(cancel_url(booking["id"]))

    assert response.status_code == 401
    assert current_seats(client, auth_headers, event["id"]) == 8


def second_user_headers(client):
    """Register and log in a second regular user (bob)."""
    client.post("/api/auth/register", json={"name": "Bob", "email": "bob@example.com", "password": "secret456"})
    token = client.post("/api/auth/login", json={"email": "bob@example.com", "password": "secret456"})
    return {"Authorization": "Bearer " + token.json()["access_token"]}


def test_cannot_cancel_someone_elses_booking(client, auth_headers, admin_headers):
    bob_headers = second_user_headers(client)
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=2)

    response = client.post(cancel_url(booking["id"]), headers=bob_headers)

    # 404, not 403: do not reveal that someone else's booking exists.
    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"
    assert current_seats(client, auth_headers, event["id"]) == 8
    [item] = client.get("/api/bookings/me", headers=auth_headers).json()
    assert item["status"] == "confirmed"


def test_admin_cannot_cancel_a_users_booking_either(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"])
    response = client.post(cancel_url(booking["id"]), headers=admin_headers)
    assert response.status_code == 404


def test_cancelling_twice_is_rejected_and_seats_are_returned_only_once(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=3)
    first = client.post(cancel_url(booking["id"]), headers=auth_headers)

    second = client.post(cancel_url(booking["id"]), headers=auth_headers)

    assert first.status_code == 200
    assert second.status_code == 409
    assert second.json()["detail"] == "Booking is already cancelled"
    assert current_seats(client, auth_headers, event["id"]) == 10  # not 13


def start_event_an_hour_ago(db_session, event_id):
    db_session.get(Event, event_id).starts_at = datetime.now(timezone.utc) - timedelta(hours=1)
    db_session.commit()


def test_cannot_cancel_after_the_event_has_started(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=2)
    start_event_an_hour_ago(db_session, event["id"])

    response = client.post(cancel_url(booking["id"]), headers=auth_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert db_session.get(Event, event["id"]).seats_available == 8  # nothing returned
    [item] = client.get("/api/bookings/me", headers=auth_headers).json()
    assert item["status"] == "confirmed"


def test_can_cancel_an_event_starting_soon(client, auth_headers, admin_headers):
    soon = (datetime.now(timezone.utc) + timedelta(minutes=5)).isoformat()
    event = create_event(client, admin_headers, starts_at=soon)
    booking = book(client, auth_headers, event["id"])
    assert client.post(cancel_url(booking["id"]), headers=auth_headers).status_code == 200


def test_concurrent_cancellation_cannot_return_the_seats_twice(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, auth_headers, event["id"], tickets=3)  # 7 seats left
    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    service = BookingService(db_session)

    stale = db_session.get(Booking, booking["id"])  # this "request" has read status = confirmed ...
    db_session.execute(                             # ... then another request cancels it and returns the seats
        text("UPDATE bookings SET status = 'cancelled' WHERE id = :id"), {"id": booking["id"]}
    )
    db_session.execute(text("UPDATE events SET seats_available = 10 WHERE id = :id"), {"id": event["id"]})
    assert stale.status == "confirmed"  # premise: our in-memory copy really is stale

    with pytest.raises(BookingAlreadyCancelled):
        service.cancel(user, booking["id"])

    assert db_session.scalar(select(Event.seats_available).where(Event.id == event["id"])) == 10  # not 13