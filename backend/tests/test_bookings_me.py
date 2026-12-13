"""Tests for GET /api/bookings/me."""
from tests.helpers import create_event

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