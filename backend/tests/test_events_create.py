"""Tests for POST /api/events (admin only)."""
from tests.helpers import event_payload


def test_admin_can_create_event(client, admin_headers):
    response = client.post("/api/events", json=event_payload(), headers=admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["id"] > 0
    assert body["code"] == "CON-001"
    assert body["name"] == "Rock Night"
    assert body["venue"] == "City Arena"
    assert body["category"] == "concert"
    assert body["ticket_price"] == 49.99
    assert body["seats_available"] == 100
    assert body["starts_at"].endswith(("Z", "+00:00"))


def test_regular_user_cannot_create_event(client, auth_headers):
    response = client.post("/api/events", json=event_payload(), headers=auth_headers)

    assert response.status_code == 403


def test_anonymous_cannot_create_event(client):
    response = client.post("/api/events", json=event_payload())

    assert response.status_code == 401