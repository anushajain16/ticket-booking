"""Tests for GET /api/events/search."""
from datetime import datetime, timedelta, timezone

from tests.helpers import create_event, in_days

URL = "/api/events/search"


def codes(response):
    """Event codes from a search response, in returned order."""
    return [e["code"] for e in response.json()]


def test_search_requires_authentication(client):
    assert client.get(URL).status_code == 401


def test_search_without_filters_returns_upcoming_sorted_by_start(client, auth_headers, admin_headers):
    create_event(client, admin_headers, code="LATE", starts_at=in_days(9))
    create_event(client, admin_headers, code="SOON", starts_at=in_days(3))
    create_event(client, admin_headers, code="PAST", starts_at=in_days(-2))

    response = client.get(URL, headers=auth_headers)

    assert response.status_code == 200
    assert codes(response) == ["SOON", "LATE"]  # past event excluded

def seed_text_events(client, admin_headers):
    create_event(client, admin_headers, code="A", name="Rock Night", venue="City Arena", category="concert")
    create_event(client, admin_headers, code="B", name="Python Summit", venue="Expo Hall", category="conference")
    create_event(client, admin_headers, code="C", name="Derby Day", venue="City Stadium", category="sports")


def test_search_by_name_is_case_insensitive_and_partial(client, auth_headers, admin_headers):
    seed_text_events(client, admin_headers)
    assert codes(client.get(URL, params={"q": "ROCK"}, headers=auth_headers)) == ["A"]
    assert codes(client.get(URL, params={"q": "sum"}, headers=auth_headers)) == ["B"]


def test_search_by_venue_is_case_insensitive_and_partial(client, auth_headers, admin_headers):
    seed_text_events(client, admin_headers)
    assert codes(client.get(URL, params={"venue": "city"}, headers=auth_headers)) == ["A", "C"]


def test_search_by_category_is_exact_and_case_insensitive(client, auth_headers, admin_headers):
    seed_text_events(client, admin_headers)
    assert codes(client.get(URL, params={"category": "Sports"}, headers=auth_headers)) == ["C"]


def test_search_with_no_matches_returns_empty_list(client, auth_headers, admin_headers):
    seed_text_events(client, admin_headers)
    response = client.get(URL, params={"q": "zzz"}, headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == []


def test_search_treats_percent_as_a_literal_character(client, auth_headers, admin_headers):
    # "%" is a SQL LIKE wildcard; it must not match every event.
    seed_text_events(client, admin_headers)
    assert codes(client.get(URL, params={"q": "%"}, headers=auth_headers)) == []


def test_search_rejects_unknown_category(client, auth_headers):
    response = client.get(URL, params={"category": "circus"}, headers=auth_headers)
    assert response.status_code == 422

def seed_price_events(client, admin_headers):
    create_event(client, admin_headers, code="CHEAP", ticket_price=10)
    create_event(client, admin_headers, code="MID", ticket_price=50)
    create_event(client, admin_headers, code="PRICEY", ticket_price=200)


def test_search_by_min_price_is_inclusive(client, auth_headers, admin_headers):
    seed_price_events(client, admin_headers)
    response = client.get(URL, params={"min_price": 50}, headers=auth_headers)
    assert sorted(codes(response)) == ["MID", "PRICEY"]


def test_search_by_max_price_is_inclusive(client, auth_headers, admin_headers):
    seed_price_events(client, admin_headers)
    response = client.get(URL, params={"max_price": 50}, headers=auth_headers)
    assert sorted(codes(response)) == ["CHEAP", "MID"]


def test_search_by_price_range(client, auth_headers, admin_headers):
    seed_price_events(client, admin_headers)
    response = client.get(URL, params={"min_price": 20, "max_price": 100}, headers=auth_headers)
    assert codes(response) == ["MID"]


def test_search_rejects_min_price_greater_than_max_price(client, auth_headers):
    response = client.get(URL, params={"min_price": 100, "max_price": 10}, headers=auth_headers)
    assert response.status_code == 422


def test_search_rejects_negative_price(client, auth_headers):
    assert client.get(URL, params={"min_price": -1}, headers=auth_headers).status_code == 422

def day(n):
    """Calendar date (UTC) n days from today, as YYYY-MM-DD."""
    return (datetime.now(timezone.utc) + timedelta(days=n)).date().isoformat()


def seed_date_events(client, admin_headers):
    create_event(client, admin_headers, code="D3", starts_at=in_days(3))
    create_event(client, admin_headers, code="D10", starts_at=in_days(10))
    create_event(client, admin_headers, code="D20", starts_at=in_days(20))


def test_search_by_date_from_is_inclusive(client, auth_headers, admin_headers):
    seed_date_events(client, admin_headers)
    response = client.get(URL, params={"date_from": day(10)}, headers=auth_headers)
    assert codes(response) == ["D10", "D20"]


def test_search_by_date_to_includes_the_whole_last_day(client, auth_headers, admin_headers):
    seed_date_events(client, admin_headers)
    response = client.get(URL, params={"date_to": day(10)}, headers=auth_headers)
    assert codes(response) == ["D3", "D10"]


def test_search_by_date_range(client, auth_headers, admin_headers):
    seed_date_events(client, admin_headers)
    response = client.get(URL, params={"date_from": day(5), "date_to": day(15)}, headers=auth_headers)
    assert codes(response) == ["D10"]


def test_search_date_range_never_returns_past_events(client, auth_headers, admin_headers):
    create_event(client, admin_headers, code="PAST", starts_at=in_days(-3))
    create_event(client, admin_headers, code="D3", starts_at=in_days(3))
    response = client.get(URL, params={"date_from": day(-10)}, headers=auth_headers)
    assert codes(response) == ["D3"]


def test_search_rejects_date_from_after_date_to(client, auth_headers):
    response = client.get(URL, params={"date_from": day(10), "date_to": day(5)}, headers=auth_headers)
    assert response.status_code == 422


def test_search_rejects_malformed_date(client, auth_headers):
    assert client.get(URL, params={"date_from": "next-friday"}, headers=auth_headers).status_code == 422

def test_search_combines_filters_with_and_logic(client, auth_headers, admin_headers):
    create_event(client, admin_headers, code="HIT", name="Rock Night", venue="City Arena",
                 category="concert", ticket_price=40, starts_at=in_days(5))
    create_event(client, admin_headers, code="WRONG-VENUE", name="Rock Night", venue="Expo Hall",
                 category="concert", ticket_price=40, starts_at=in_days(5))
    create_event(client, admin_headers, code="WRONG-PRICE", name="Rock Night", venue="City Arena",
                 category="concert", ticket_price=400, starts_at=in_days(5))
    create_event(client, admin_headers, code="WRONG-DATE", name="Rock Night", venue="City Arena",
                 category="concert", ticket_price=40, starts_at=in_days(30))

    response = client.get(URL, params={
        "q": "rock", "venue": "arena", "category": "concert",
        "min_price": 10, "max_price": 100,
        "date_from": day(1), "date_to": day(10),
    }, headers=auth_headers)

    assert response.status_code == 200
    assert codes(response) == ["HIT"]


def test_search_response_has_the_same_shape_as_the_event_list(client, auth_headers, admin_headers):
    create_event(client, admin_headers, code="X1")
    item = client.get(URL, headers=auth_headers).json()[0]
    assert set(item) == {"id", "code", "name", "venue", "category", "starts_at",
                         "ticket_price", "seats_available"}