"""Datetimes must round-trip through the database as timezone-aware UTC."""
from datetime import datetime, timedelta, timezone

from app.models import Event


def test_datetimes_round_trip_as_utc_aware(db_session):
    ist = timezone(timedelta(hours=5, minutes=30))
    event = Event(
        code="TZ-1", name="n", venue="v", category="c",
        starts_at=datetime(2030, 1, 1, 15, 30, tzinfo=ist),
        ticket_price=10, seats_available=5,
    )
    db_session.add(event)
    db_session.commit()
    db_session.expire_all()

    loaded = db_session.get(Event, event.id)

    assert loaded.starts_at.tzinfo is not None
    assert loaded.starts_at == datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc)