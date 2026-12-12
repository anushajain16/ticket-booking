"""Tests for GET /api/events (upcoming events for any logged-in user)."""
from tests.helpers import create_event, in_days


def test_list_returns_upcoming_events_sorted_by_date(client, admin_headers, auth_headers):
    create_event(client, admin_headers, code="LATE", starts_at=in_days(20))
    create_event(client, admin_headers, code="SOON", starts_at=in_days(2))

    response = client.get("/api/events", headers=auth_headers)

    assert response.status_code == 200
    assert [e["code"] for e in response.json()] == ["SOON", "LATE"]


def test_list_excludes_past_events(client, admin_headers, auth_headers):
    create_event(client, admin_headers, code="OLD", starts_at=in_days(-1))
    create_event(client, admin_headers, code="NEW", starts_at=in_days(1))

    response = client.get("/api/events", headers=auth_headers)

    assert [e["code"] for e in response.json()] == ["NEW"]


def test_list_is_empty_when_there_are_no_events(client, auth_headers):
    response = client.get("/api/events", headers=auth_headers)

    assert response.status_code == 200
    assert response.json() == []


def test_list_requires_authentication(client):
    assert client.get("/api/events").status_code == 401