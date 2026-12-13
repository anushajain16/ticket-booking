"""Tests for scripts/seed_events.py (demo data for development and screenshots)."""
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.models import Event
from app.scripts.seed_events import main, seed_events


def event_count(db_session):
    return db_session.scalar(select(func.count()).select_from(Event))


# --- Cycle 3: demo data ---------------------------------------------------------

def test_seed_creates_a_varied_set_of_upcoming_events(db_session):
    created = seed_events(db_session)

    events = list(db_session.scalars(select(Event)))
    assert created == len(events) >= 10
    assert {e.category for e in events} == {"concert", "conference", "sports", "theatre"}
    assert all(e.starts_at > datetime.now(timezone.utc) for e in events)


def test_seed_includes_a_sold_out_event_for_testing_the_ui(db_session):
    seed_events(db_session)
    assert db_session.scalar(select(func.count()).select_from(Event).where(Event.seats_available == 0)) == 1


def test_seed_is_idempotent(db_session):
    first = seed_events(db_session)
    second = seed_events(db_session)

    assert first > 0
    assert second == 0
    assert event_count(db_session) == first


def test_seeded_events_are_found_by_the_search_endpoint(client, db_session, auth_headers):
    seed_events(db_session)

    response = client.get("/api/events/search", params={"category": "sports"}, headers=auth_headers)

    assert response.status_code == 200
    assert len(response.json()) >= 2
    assert all(e["category"] == "sports" for e in response.json())


def test_script_main_reports_how_many_events_were_created(db_session, capsys):
    assert main(session_factory=lambda: db_session) == 0
    assert "Created" in capsys.readouterr().out