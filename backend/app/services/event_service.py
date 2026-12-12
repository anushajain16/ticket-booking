"""Business logic for managing events.

No HTTP concerns here: domain exceptions are raised and the router maps
them to status codes.
"""
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.models import Booking, Event
from app.schemas.event import EventCreate
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

class EventCodeAlreadyExists(Exception):
    """Raised when another event already uses the given code."""

class EventHasBookings(Exception):
    """Raised when deleting an event that already has bookings."""

def _escape_like(text: str) -> str:
        """Escape LIKE wildcards so user input is matched literally."""
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

class EventService:
    def __init__(self, db: Session):
        self.db = db

    def create(self, data: EventCreate) -> Event:
        if self._code_taken(data.code):
            raise EventCodeAlreadyExists(data.code)

        event = Event(**data.model_dump())
        self.db.add(event)
        self._commit()
        self.db.refresh(event)
        return event

    def update(self, event_id: int, data: EventCreate) -> Event:
        event = self._get(event_id)
        if self._code_taken(data.code, exclude_id=event_id):
            raise EventCodeAlreadyExists(data.code)

        for field, value in data.model_dump().items():
            setattr(event, field, value)
        self._commit()
        self.db.refresh(event)
        return event

    def search(self, q: str | None = None, venue: str | None = None,
               category: str | None = None, min_price: Decimal | None = None,
               max_price: Decimal | None = None, date_from: date | None = None,
               date_to: date | None = None) -> list[Event]:
        now = datetime.now(timezone.utc)
        stmt = select(Event).where(Event.starts_at >= now)
        if q:
            stmt = stmt.where(Event.name.ilike(f"%{_escape_like(q)}%", escape="\\"))
        if venue:
            stmt = stmt.where(Event.venue.ilike(f"%{_escape_like(venue)}%", escape="\\"))
        if category:
            stmt = stmt.where(Event.category == category.lower())
        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)
        if date_from is not None:
            # Start of the first day, UTC.
            start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
            stmt = stmt.where(Event.starts_at >= start)
        if date_to is not None:
            # Strictly before the next day, so the whole last day is included.
            end = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=timezone.utc)
            stmt = stmt.where(Event.starts_at < end)
        return list(self.db.scalars(stmt.order_by(Event.starts_at)))

    def _get(self, event_id: int) -> Event:
        event = self.db.get(Event, event_id)
        if event is None:
            raise EventNotFound(event_id)
        return event

    def _code_taken(self, code: str, exclude_id: int | None = None) -> bool:
        query = self.db.query(Event).filter(Event.code == code)
        if exclude_id is not None:
            query = query.filter(Event.id != exclude_id)
        return query.first() is not None

    def _commit(self) -> None:
        try:
            self.db.commit()
        except IntegrityError:
            # A concurrent request won the race; the unique constraint caught it
            self.db.rollback()
            raise EventCodeAlreadyExists()

    def list_upcoming(self) -> list[Event]:
        """Events that have not started yet, soonest first."""
        now = datetime.now(timezone.utc)
        return (
            self.db.query(Event)
            .filter(Event.starts_at > now)
            .order_by(Event.starts_at)
            .all()
        )

    def delete(self, event_id: int) -> None:
        event = self._get(event_id)
        has_bookings = (
            self.db.query(Booking).filter(Booking.event_id == event_id).first() is not None
        )
        if has_bookings:
            # Keep booking history intact instead of orphaning it
            raise EventHasBookings(event_id)
        self.db.delete(event)
        self.db.commit()

class EventNotFound(Exception):
    """Raised when no event exists with the given id."""