"""Tests for GET /api/bookings/me."""
from tests.helpers import create_event
from datetime import datetime, timedelta, timezone
from app.models import Booking, Event
from sqlalchemy import event as sa_event

URL = "/api/bookings/me"


def book(client, headers, event_id, tickets=1):
    response = client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_my_bookings_requires_authentication(client):
    assert client.get(URL).status_code == 401


def test_my_bookings_is_empty_for_a_new_user(client, auth_headers):
    response = client.get(URL, headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == []


def test_my_bookings_returns_booking_with_event_details(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, code="ROCK-1", name="Rock Night",
                         venue="City Arena", category="concert", ticket_price=49.99)
    booking = book(client, auth_headers, event["id"], tickets=3)

    response = client.get(URL, headers=auth_headers)

    assert response.status_code == 200
    [item] = response.json()
    assert item["id"] == booking["id"]
    assert item["tickets"] == 3
    assert item["total_price"] == 149.97
    assert item["status"] == "confirmed"
    assert item["booked_at"] == booking["booked_at"]
    assert item["event"] == {
        "id": event["id"], "code": "ROCK-1", "name": "Rock Night",
        "venue": "City Arena", "category": "concert", "starts_at": event["starts_at"],
    }


def second_user_headers(client):
    """Register and log in a second regular user (bob)."""
    client.post("/api/auth/register", json={"name": "Bob", "email": "bob@example.com", "password": "secret456"})
    token = client.post("/api/auth/login", json={"email": "bob@example.com", "password": "secret456"})
    return {"Authorization": "Bearer " + token.json()["access_token"]}


def test_users_only_see_their_own_bookings(client, auth_headers, admin_headers):
    bob_headers = second_user_headers(client)
    event = create_event(client, admin_headers, seats_available=100)
    alice_booking = book(client, auth_headers, event["id"], tickets=1)
    bob_booking = book(client, bob_headers, event["id"], tickets=2)

    alice_ids = [b["id"] for b in client.get(URL, headers=auth_headers).json()]
    bob_ids = [b["id"] for b in client.get(URL, headers=bob_headers).json()]

    assert alice_ids == [alice_booking["id"]]
    assert bob_ids == [bob_booking["id"]]


def test_a_user_with_no_bookings_sees_nothing_even_if_others_have_some(client, auth_headers, admin_headers):
    bob_headers = second_user_headers(client)
    event = create_event(client, admin_headers)
    book(client, bob_headers, event["id"])
    assert client.get(URL, headers=auth_headers).json() == []


def test_bookings_are_listed_newest_first(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers, seats_available=100)
    first = book(client, auth_headers, event["id"])
    second = book(client, auth_headers, event["id"])
    third = book(client, auth_headers, event["id"])

    ids = [b["id"] for b in client.get(URL, headers=auth_headers).json()]

    assert ids == [third["id"], second["id"], first["id"]]


def test_ordering_follows_booking_time_not_row_id(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers, seats_available=100)
    older_id_but_newer = book(client, auth_headers, event["id"])
    newer_id_but_older = book(client, auth_headers, event["id"])
    # Make the row with the higher id the OLDER booking.
    row = db_session.get(Booking, newer_id_but_older["id"])
    row.booked_at = datetime.now(timezone.utc) - timedelta(days=1)
    db_session.commit()

    ids = [b["id"] for b in client.get(URL, headers=auth_headers).json()]

    assert ids == [older_id_but_newer["id"], newer_id_but_older["id"]]


def test_confirmed_booking_for_a_future_event_can_be_cancelled(client, auth_headers, admin_headers):
    event = create_event(client, admin_headers)
    book(client, auth_headers, event["id"])
    [item] = client.get(URL, headers=auth_headers).json()
    assert item["can_cancel"] is True


def test_booking_for_an_event_that_has_started_cannot_be_cancelled(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers)
    book(client, auth_headers, event["id"])
    db_session.get(Event, event["id"]).starts_at = datetime.now(timezone.utc) - timedelta(hours=1)
    db_session.commit()

    [item] = client.get(URL, headers=auth_headers).json()

    assert item["can_cancel"] is False


def test_cancelled_booking_cannot_be_cancelled_again(client, auth_headers, admin_headers, db_session):
    event = create_event(client, admin_headers)
    booking = book(client, auth_headers, event["id"])
    db_session.get(Booking, booking["id"]).status = "cancelled"
    db_session.commit()

    [item] = client.get(URL, headers=auth_headers).json()

    assert item["status"] == "cancelled"
    assert item["can_cancel"] is False


def test_listing_bookings_loads_events_in_a_constant_number_of_queries(
    client, auth_headers, admin_headers, db_session
):
    for i in range(5):
        event = create_event(client, admin_headers, code=f"N-{i}")
        book(client, auth_headers, event["id"])
    db_session.expire_all()

    event_selects = []
    engine = db_session.get_bind()

    def record(conn, cursor, statement, *args):
        if statement.lstrip().upper().startswith("SELECT") and "FROM events" in statement:
            event_selects.append(statement)

    sa_event.listen(engine, "before_cursor_execute", record)
    try:
        response = client.get(URL, headers=auth_headers)
    finally:
        sa_event.remove(engine, "before_cursor_execute", record)

    assert len(response.json()) == 5
    assert len(event_selects) <= 1  # one query for all events, not one per booking