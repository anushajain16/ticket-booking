"""Business logic for booking tickets."""
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.models import Booking, Event, User
from app.services.event_service import EventNotFound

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
        event = self.db.get(Event, event_id)
        if event is None:
            raise EventNotFound()
        if event.starts_at <= datetime.now(timezone.utc):
            raise EventAlreadyStarted()
        if tickets > event.seats_available:
            raise InsufficientSeats(tickets, event.seats_available)
        event.seats_available -= tickets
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