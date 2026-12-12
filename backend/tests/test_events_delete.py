"""Tests for DELETE /api/events/{id} (admin only)."""
from app.models import Booking, User
from tests.helpers import create_event


def test_admin_can_delete_event(client, admin_headers, auth_headers):
    event = create_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 204
    assert client.get("/api/events", headers=auth_headers).json() == []


def test_delete_unknown_event_returns_404(client, admin_headers):
    response = client.delete("/api/events/999", headers=admin_headers)

    assert response.status_code == 404


def test_regular_user_cannot_delete_event(client, admin_headers, auth_headers):
    event = create_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=auth_headers)

    assert response.status_code == 403


def test_event_with_bookings_cannot_be_deleted(client, admin_headers, db_session):
    event = create_event(client, admin_headers)
    user = User(name="Bob", email="bob@example.com", hashed_password="x", role="user")
    db_session.add(user)
    db_session.commit()
    db_session.add(Booking(user_id=user.id, event_id=event["id"], tickets=1, total_price=49.99))
    db_session.commit()

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 409
    assert "booking" in response.json()["detail"].lower()