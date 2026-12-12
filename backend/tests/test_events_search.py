"""Tests for GET /api/events/search."""
from tests.helpers import create_event, in_days

URL = "/api/events/search"


def codes(response):
    """Event codes from a search response, in returned order."""
    return [e["code"] for e in response.json()]


# --- Cycle 1: route, auth, upcoming-only ---------------------------------

def test_search_requires_authentication(client):
    assert client.get(URL).status_code == 401


def test_search_without_filters_returns_upcoming_sorted_by_start(client, auth_headers, admin_headers):
    create_event(client, admin_headers, code="LATE", starts_at=in_days(9))
    create_event(client, admin_headers, code="SOON", starts_at=in_days(3))
    create_event(client, admin_headers, code="PAST", starts_at=in_days(-2))

    response = client.get(URL, headers=auth_headers)

    assert response.status_code == 200
    assert codes(response) == ["SOON", "LATE"]  # past event excluded