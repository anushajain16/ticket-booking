"""Tests for POST /api/events/{id}/book."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select , text
import pytest
from app.models import Booking, Event, User
from tests.helpers import create_event, in_days, event_payload
from app.services.booking_service import BookingService, InsufficientSeats
from app.services.event_service import EventNotFound

def book_url(event_id):
    return f"/api/events/{event_id}/book"


def current_seats(client, headers, event_id):
    """Seats left on an event, read back through the public list endpoint."""
    events = client.get("/api/events", headers=headers).json()
    return next(e["seats_available"] for e in events if e["id"] == event_id)


def booking_count(db_session):
    return db_session.scalar(select(func.count()).select_from(Booking))


def my_id(client, headers):
    return client.get("/api/auth/me", headers=headers).json()["id"]


def test_user_can_book_tickets(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, ticket_price=49.99, seats_available=100)

    response = client.post(book_url(event["id"]), json={"tickets": 3}, headers=auth_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["event_id"] == event["id"]
    assert body["tickets"] == 3
    assert body["total_price"] == 149.97  # 49.99 x 3, exact (Decimal maths)
    assert body["status"] == "confirmed"


def test_booking_decreases_available_seats(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)
    client.post(book_url(event["id"]), json={"tickets": 3}, headers=auth_headers)
    assert current_seats(client, auth_headers, event["id"]) == 97


def test_booking_is_stored_for_the_current_user_with_a_timestamp(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers)

    response = client.post(book_url(event["id"]), json={"tickets": 2}, headers=auth_headers)

    stored = db_session.get(Booking, response.json()["id"])
    assert stored.user_id == my_id(client, auth_headers)
    assert stored.event_id == event["id"]
    assert stored.tickets == 2
    assert stored.status == "confirmed"
    booked_at = datetime.fromisoformat(response.json()["booked_at"])
    assert booked_at.tzinfo is not None
    assert abs(datetime.now(timezone.utc) - booked_at) < timedelta(minutes=1)


def test_booking_an_unknown_event_returns_404(client, auth_headers):
    response = client.post(book_url(9999), json={"tickets": 1}, headers=auth_headers)
    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_anonymous_cannot_book(client, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)
    response = client.post(book_url(event["id"]), json={"tickets": 1})
    assert response.status_code == 401
    assert current_seats(client, admin_headers, event["id"]) == 100


@pytest.mark.parametrize("bad_tickets", [0, -1, 1.5, 2.0, "2", True, None, 1_000_001])
def test_invalid_ticket_counts_are_rejected_and_nothing_changes(
    client, auth_headers, admin_headers, db_session, bad_tickets
):
    event = create_event(client, admin_headers, seats_available=100)

    response = client.post(book_url(event["id"]), json={"tickets": bad_tickets}, headers=auth_headers)

    assert response.status_code == 422
    assert current_seats(client, auth_headers, event["id"]) == 100
    assert booking_count(db_session) == 0


def test_missing_tickets_field_is_rejected(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers)
    response = client.post(book_url(event["id"]), json={}, headers=auth_headers)
    assert response.status_code == 422


def test_cannot_book_more_tickets_than_seats_available(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=5)

    response = client.post(book_url(event["id"]), json={"tickets": 6}, headers=auth_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Not enough seats available: requested 6, only 5 left"
    assert current_seats(client, auth_headers, event["id"]) == 5
    assert booking_count(db_session) == 0


def test_booking_all_remaining_seats_works_and_then_the_event_is_sold_out(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=5)

    first = client.post(book_url(event["id"]), json={"tickets": 5}, headers=auth_headers)
    second = client.post(book_url(event["id"]), json={"tickets": 1}, headers=auth_headers)

    assert first.status_code == 201
    assert current_seats(client, auth_headers, event["id"]) == 0
    assert second.status_code == 409
    assert second.json()["detail"] == "Not enough seats available: requested 1, only 0 left"


def test_seats_never_go_negative_across_several_bookings(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=4)
    statuses = [
        client.post(book_url(event["id"]), json={"tickets": 3}, headers=auth_headers).status_code
        for _ in range(3)
    ]
    assert statuses == [201, 409, 409]
    assert current_seats(client, auth_headers, event["id"]) == 1


def test_cannot_book_an_event_that_already_started(client, auth_headers, admin_headers, db_session):
    # Admins may create past events (see design notes); they just can't be booked.
    event = create_event(client, admin_headers, starts_at=in_days(-1), seats_available=100)

    response = client.post(book_url(event["id"]), json={"tickets": 1}, headers=auth_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert booking_count(db_session) == 0


def test_cannot_book_an_event_that_started_a_minute_ago(client, auth_headers, admin_headers):
    started = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    event = create_event(client, admin_headers, starts_at=started)
    response = client.post(book_url(event["id"]), json={"tickets": 1}, headers=auth_headers)
    assert response.status_code == 409


def test_can_book_an_event_starting_soon(client, auth_headers, admin_headers):
    soon = (datetime.now(timezone.utc) + timedelta(minutes=5)).isoformat()
    event = create_event(client, admin_headers, starts_at=soon)
    response = client.post(book_url(event["id"]), json={"tickets": 1}, headers=auth_headers)
    assert response.status_code == 201


def test_total_price_is_frozen_at_booking_time(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, ticket_price=50, seats_available=100)
    first = client.post(book_url(event["id"]), json={"tickets": 2}, headers=auth_headers).json()

    # The admin raises the price afterwards (PUT is a full replace).
    changed = event_payload(ticket_price=80, seats_available=98)
    assert client.put(f"/api/events/{event['id']}", json=changed, headers=admin_headers).status_code == 200
    second = client.post(book_url(event["id"]), json={"tickets": 2}, headers=auth_headers).json()

    assert first["total_price"] == 100.0   # old price x 2
    assert second["total_price"] == 160.0  # new price x 2
    assert float(db_session.get(Booking, first["id"]).total_price) == 100.0  # still stored as booked


def test_booking_cannot_oversell_when_seats_are_taken_concurrently(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=5)
    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    service = BookingService(db_session)

    db_session.get(Event, event["id"])  # this "request" has read seats = 5 ...
    db_session.execute(                 # ... then another request takes every seat
        text("UPDATE events SET seats_available = 0 WHERE id = :id"), {"id": event["id"]}
    )

    with pytest.raises(InsufficientSeats) as error:
        service.book(user, event["id"], 1)

    assert error.value.available == 0  # reports the real, fresh number
    assert booking_count(db_session) == 0
    assert db_session.scalar(select(Event.seats_available).where(Event.id == event["id"])) == 0


def test_booking_an_event_deleted_mid_request_is_reported_as_not_found(client, auth_headers, db_session):
    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    service = BookingService(db_session)
    # Simulate the race: the lookup succeeds, but the row is gone before the UPDATE.
    ghost = Event(id=9999, ticket_price=10)
    service._load_bookable_event = lambda event_id: ghost

    with pytest.raises(EventNotFound):
        service.book(user, 9999, 1)