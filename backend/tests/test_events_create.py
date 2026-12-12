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

def test_duplicate_event_code_is_rejected(client, admin_headers):
    client.post("/api/events", json=event_payload(), headers=admin_headers)

    response = client.post(
        "/api/events", json=event_payload(name="Another show"), headers=admin_headers
    )

    assert response.status_code == 409
    assert "code" in response.json()["detail"].lower()


def test_event_code_uniqueness_ignores_case_and_spaces(client, admin_headers):
    client.post("/api/events", json=event_payload(code="CON-001"), headers=admin_headers)

    response = client.post(
        "/api/events", json=event_payload(code="  con-001 "), headers=admin_headers
    )

    assert response.status_code == 409


def test_event_code_is_stored_upper_cased(client, admin_headers):
    response = client.post(
        "/api/events", json=event_payload(code="con-009"), headers=admin_headers
    )

    assert response.json()["code"] == "CON-009"


def test_category_is_stored_lower_cased(client, admin_headers):
    response = client.post(
        "/api/events", json=event_payload(category="Concert"), headers=admin_headers
    )

    assert response.json()["category"] == "concert"


def test_negative_price_is_rejected(client, admin_headers):
    response = client.post(
        "/api/events", json=event_payload(ticket_price=-1), headers=admin_headers
    )

    assert response.status_code == 422


def test_negative_seats_are_rejected(client, admin_headers):
    response = client.post(
        "/api/events", json=event_payload(seats_available=-5), headers=admin_headers
    )

    assert response.status_code == 422


def test_blank_name_is_rejected(client, admin_headers):
    response = client.post("/api/events", json=event_payload(name=""), headers=admin_headers)

    assert response.status_code == 422


def test_missing_venue_is_rejected(client, admin_headers):
    payload = event_payload()
    del payload["venue"]

    response = client.post("/api/events", json=payload, headers=admin_headers)

    assert response.status_code == 422