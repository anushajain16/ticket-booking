"""Business logic for managing events.

No HTTP concerns here: domain exceptions are raised and the router maps
them to status codes.
"""
from datetime import datetime, time, timedelta, timezone
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models import Booking, Event
from app.schemas.event import EventCreate
from app.schemas.event_search import EventSearchCriteria

class EventCodeAlreadyExists(Exception):
    """Raised when another event already uses the given code."""

class EventHasBookings(Exception):
    """Raised when deleting an event that already has bookings."""

def _escape_like(text: str) -> str:
    """Escape LIKE wildcards so user input is matched literally."""
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


# --- Search filters --------------------------------------------------------
# Each function turns one optional criterion into a SQL condition (or None
# when the criterion is not set). To support a new filter, add a function
# and list it in _SEARCH_FILTERS; EventService.search stays unchanged.

def _name_filter(c: EventSearchCriteria):
    if c.q:
        return Event.name.ilike(f"%{_escape_like(c.q)}%", escape="\\")

def _venue_filter(c: EventSearchCriteria):
    if c.venue:
        return Event.venue.ilike(f"%{_escape_like(c.venue)}%", escape="\\")

def _category_filter(c: EventSearchCriteria):
    if c.category:
        return Event.category == c.category

def _min_price_filter(c: EventSearchCriteria):
    if c.min_price is not None:
        return Event.ticket_price >= c.min_price

def _max_price_filter(c: EventSearchCriteria):
    if c.max_price is not None:
        return Event.ticket_price <= c.max_price

def _date_from_filter(c: EventSearchCriteria):
    if c.date_from is not None:
        return Event.starts_at >= datetime.combine(c.date_from, time.min, tzinfo=timezone.utc)

def _date_to_filter(c: EventSearchCriteria):
    if c.date_to is not None:
        # Strictly before the next day, so the whole last day is included.
        return Event.starts_at < datetime.combine(c.date_to + timedelta(days=1), time.min, tzinfo=timezone.utc)

_SEARCH_FILTERS = (
    _name_filter, _venue_filter, _category_filter,
    _min_price_filter, _max_price_filter, _date_from_filter, _date_to_filter,
)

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

    def add_seats(self, event_id: int, seats: int) -> Event:
        """Add seats with one atomic UPDATE (seats = seats + n).

        The database does the arithmetic, so concurrent changes (other
        admins, bookings) are never overwritten by a stale in-memory value.
        """
        result = self.db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats)
        )
        if result.rowcount == 0:
            self.db.rollback()
            raise EventNotFound()
        self.db.commit()
        return self._get(event_id)

    def search(self, criteria: EventSearchCriteria) -> list[Event]:
        """Upcoming events matching ALL given filters, soonest first.

        Past events are never returned (they cannot be booked); a date range
        only narrows the upcoming events further.
        """
        now = datetime.now(timezone.utc)
        conditions = [Event.starts_at >= now]
        for build in _SEARCH_FILTERS:
            condition = build(criteria)
            if condition is not None:
                conditions.append(condition)
        return list(self.db.scalars(select(Event).where(*conditions).order_by(Event.starts_at)))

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