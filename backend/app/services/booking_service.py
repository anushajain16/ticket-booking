"""Business logic for booking tickets."""
from sqlalchemy.orm import Session

from app.models import Booking, Event, User
from app.services.event_service import EventNotFound


class BookingService:
    def __init__(self, db: Session):
        self.db = db

    def book(self, user: User, event_id: int, tickets: int) -> Booking:
        event = self.db.get(Event, event_id)
        if event is None:
            raise EventNotFound()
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