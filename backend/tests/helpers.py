"""Small builders shared by the event/booking tests."""
from datetime import datetime, timedelta, timezone


def in_days(days: int) -> str:
    """ISO timestamp `days` from now (negative = in the past)."""
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def event_payload(**overrides) -> dict:
    payload = {
        "code": "CON-001",
        "name": "Rock Night",
        "venue": "City Arena",
        "category": "concert",
        "starts_at": in_days(7),
        "ticket_price": 49.99,
        "seats_available": 100,
    }
    payload.update(overrides)
    return payload


def create_event(client, headers, **overrides) -> dict:
    """Create an event through the API as an admin and return its JSON."""
    response = client.post("/api/events", json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()