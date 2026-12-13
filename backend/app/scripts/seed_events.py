"""Insert demo events for development and README screenshots.

    python -m scripts.seed_events

Safe to run repeatedly: events whose code already exists are skipped.
All dates are relative to "now", so the data is always upcoming.
"""
import sys
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal
from app.models import Event

# (code, name, venue, category, days from now, hour (UTC), price, seats)
DEMO_EVENTS = [
    ("DEMO-C01", "Neon Nights Live", "Skyline Arena", "concert", 3, 19, "59.99", 250),
    ("DEMO-C02", "Acoustic Evenings", "Riverside Hall", "concert", 8, 18, "25.00", 120),
    ("DEMO-C03", "Symphony Under the Stars", "Botanical Gardens", "concert", 20, 20, "89.50", 400),
    ("DEMO-K01", "PyCon Ahmedabad", "Convention Centre", "conference", 12, 9, "149.00", 300),
    ("DEMO-K02", "Cloud & DevOps Summit", "Tech Park Auditorium", "conference", 25, 10, "199.99", 500),
    ("DEMO-K03", "Design Systems Day", "Creative Hub", "conference", 40, 9, "79.00", 80),
    ("DEMO-S01", "City Derby: United vs Rovers", "National Stadium", "sports", 5, 17, "35.00", 5000),
    ("DEMO-S02", "Premier Cricket League Final", "Riverfront Ground", "sports", 15, 14, "45.00", 8000),
    ("DEMO-S03", "City Marathon Expo", "Exhibition Ground", "sports", 30, 8, "10.00", 1000),
    ("DEMO-T01", "Hamlet", "Grand Theatre", "theatre", 6, 19, "40.00", 150),
    ("DEMO-T02", "The Improv Show", "Comedy Cellar", "theatre", 10, 21, "18.00", 60),
    ("DEMO-T03", "Sold-Out Gala Night", "Opera House", "theatre", 7, 19, "120.00", 0),  # sold out on purpose
]


def seed_events(db: Session, now: datetime | None = None) -> int:
    """Insert the demo events that do not exist yet; return how many were added."""
    now = now or datetime.now(timezone.utc)
    existing = set(db.scalars(select(Event.code)))
    created = 0
    for code, name, venue, category, days, hour, price, seats in DEMO_EVENTS:
        if code in existing:
            continue
        starts_at = datetime.combine((now + timedelta(days=days)).date(), time(hour), tzinfo=timezone.utc)
        db.add(Event(code=code, name=name, venue=venue, category=category,
                     starts_at=starts_at, ticket_price=price, seats_available=seats))
        created += 1
    db.commit()
    return created


def main(session_factory=SessionLocal) -> int:
    db = session_factory()
    try:
        Base.metadata.create_all(bind=db.get_bind())  # safe on a fresh database
        created = seed_events(db)
        print(f"Created {created} demo event(s).")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())