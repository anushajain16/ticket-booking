"""Business logic for booking tickets."""
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.models import Booking, Event, User
from app.services.event_service import EventNotFound
from sqlalchemy import select, update

class InsufficientSeats(Exception):
    """More tickets requested than seats left."""

    def __init__(self, requested: int, available: int):
        self.requested = requested
        self.available = available
        super().__init__(f"Not enough seats available: requested {requested}, only {available} left")

class EventAlreadyStarted(Exception):
    """The event's start time has passed, so it can no longer be booked."""

class BookingService:
    def __init__(self, db: Session):
        self.db = db

    def book(self, user: User, event_id: int, tickets: int) -> Booking:
        # populate_existing: always read fresh values, never a stale cached row.
        event = self.db.scalar(
            select(Event).where(Event.id == event_id).execution_options(populate_existing=True)
        )
        if event is None:
            raise EventNotFound()
        if event.starts_at <= datetime.now(timezone.utc):
            raise EventAlreadyStarted()

        # Atomic reservation: the database only decrements if enough seats are
        # left, so concurrent requests can never push seats below zero.
        reserved = self.db.execute(
            update(Event)
            .where(Event.id == event.id, Event.seats_available >= tickets)
            .values(seats_available=Event.seats_available - tickets)
            .execution_options(synchronize_session=False)
        )
        if reserved.rowcount == 0:
            # Nothing was written, so there is nothing to roll back.
            available = self.db.scalar(select(Event.seats_available).where(Event.id == event_id))
            if available is None:  # deleted in the meantime
                raise EventNotFound()
            raise InsufficientSeats(tickets, available)

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            total_price=event.ticket_price * tickets,
        )
        self.db.add(booking)
        self.db.commit()
        self.db.refresh(booking)
        return booking