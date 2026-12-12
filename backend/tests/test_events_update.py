"""Tests for PUT /api/events/{id} (admin only)."""
from tests.helpers import create_event, event_payload


def test_admin_can_update_event(client, admin_headers):
    event = create_event(client, admin_headers)

    response = client.put(
        f"/api/events/{event['id']}",
        json=event_payload(name="Renamed Show", ticket_price=75, venue="New Hall"),
        headers=admin_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == event["id"]
    assert body["name"] == "Renamed Show"
    assert body["venue"] == "New Hall"
    assert body["ticket_price"] == 75


def test_event_can_keep_its_own_code_when_updated(client, admin_headers):
    event = create_event(client, admin_headers, code="KEEP-1")

    response = client.put(
        f"/api/events/{event['id']}",
        json=event_payload(code="KEEP-1", name="Same code"),
        headers=admin_headers,
    )

    assert response.status_code == 200


def test_update_rejects_code_used_by_another_event(client, admin_headers):
    create_event(client, admin_headers, code="TAKEN")
    other = create_event(client, admin_headers, code="OTHER")

    response = client.put(
        f"/api/events/{other['id']}",
        json=event_payload(code="taken"),
        headers=admin_headers,
    )

    assert response.status_code == 409
    assert "code" in response.json()["detail"].lower()


def test_update_unknown_event_returns_404(client, admin_headers):
    response = client.put("/api/events/999", json=event_payload(), headers=admin_headers)

    assert response.status_code == 404


def test_update_rejects_invalid_data(client, admin_headers):
    event = create_event(client, admin_headers)

    response = client.put(
        f"/api/events/{event['id']}",
        json=event_payload(ticket_price=-5),
        headers=admin_headers,
    )

    assert response.status_code == 422


def test_regular_user_cannot_update_event(client, admin_headers, auth_headers):
    event = create_event(client, admin_headers)

    response = client.put(
        f"/api/events/{event['id']}", json=event_payload(), headers=auth_headers
    )

    assert response.status_code == 403