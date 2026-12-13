"""Business logic for booking tickets.

The service raises domain exceptions; the router maps them to HTTP codes.
"""
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.models import Booking, Event, User
from app.services.event_service import EventNotFound

class BookingNotFound(Exception):
    """No such booking (or it belongs to someone else)."""

class EventAlreadyStarted(Exception):
    """The event's start time has passed, so it can no longer be booked."""


class InsufficientSeats(Exception):
    """More tickets requested than seats left."""

    def __init__(self, requested: int, available: int):
        self.requested = requested
        self.available = available
        super().__init__(f"Not enough seats available: requested {requested}, only {available} left")


class BookingService:
    def __init__(self, db: Session):
        self.db = db

    def book(self, user: User, event_id: int, tickets: int) -> Booking:
        """Book `tickets` seats for `user`; seats and booking commit together."""
        event = self._load_bookable_event(event_id)
        self._reserve_seats(event.id, tickets)

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            # Price snapshot: later price changes never affect this booking.
            total_price=event.ticket_price * tickets,
        )
        self.db.add(booking)
        # One commit: if anything above fails, the seat change is discarded too.
        self.db.commit()
        self.db.refresh(booking)
        return booking

    def cancel(self, user: User, booking_id: int) -> Booking:
        """Cancel `user`'s booking and return its tickets to the event.

        Rules: only the owner, only while confirmed, only before the event
        starts. The status change and the seat refund commit together.
        """
        booking = self._load_owned_booking(user, booking_id)
        if booking.status == "cancelled":
            raise BookingAlreadyCancelled()
        if booking.event.starts_at <= datetime.now(timezone.utc):
            raise EventAlreadyStarted()

        self._claim_cancellation(booking)
        self._release_seats(booking.event_id, booking.tickets)
        self.db.commit()
        self.db.refresh(booking)
        return booking

    def _load_owned_booking(self, user: User, booking_id: int) -> Booking:
        booking = self.db.get(Booking, booking_id)
        # Someone else's booking is reported as "not found" (no information leak).
        if booking is None or booking.user_id != user.id:
            raise BookingNotFound()
        return booking

    def _claim_cancellation(self, booking: Booking) -> None:
        """Atomically flip confirmed -> cancelled; only one request can win.

        The checks in `cancel` give friendly errors; this conditional UPDATE
        is the authority, so seats can never be returned twice, even for
        concurrent requests.
        """
        claimed = self.db.execute(
            update(Booking)
            .where(Booking.id == booking.id, Booking.status == "confirmed")
            .values(status="cancelled")
            .execution_options(synchronize_session=False)
        )
        if claimed.rowcount == 0:
            raise BookingAlreadyCancelled()

    def _release_seats(self, event_id: int, tickets: int) -> None:
        """Atomically give `tickets` seats back (seats = seats + n)."""
        self.db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + tickets)
            .execution_options(synchronize_session=False)
        )

    def _load_bookable_event(self, event_id: int) -> Event:
        """Fetch the event (fresh from the DB) and ensure it has not started."""
        event = self.db.scalar(
            select(Event).where(Event.id == event_id).execution_options(populate_existing=True)
        )
        if event is None:
            raise EventNotFound()
        if event.starts_at <= datetime.now(timezone.utc):
            raise EventAlreadyStarted()
        return event

    def _reserve_seats(self, event_id: int, tickets: int) -> None:
        """Atomically take `tickets` seats, or raise InsufficientSeats.

        The condition `seats_available >= tickets` lives inside the UPDATE, so
        the database decides. Concurrent requests can never oversell, and no
        check-then-write gap exists.
        """
        reserved = self.db.execute(
            update(Event)
            .where(Event.id == event_id, Event.seats_available >= tickets)
            .values(seats_available=Event.seats_available - tickets)
            .execution_options(synchronize_session=False)
        )
        if reserved.rowcount == 0:
            # Nothing was written, so there is nothing to roll back.
            available = self.db.scalar(select(Event.seats_available).where(Event.id == event_id))
            if available is None:  # deleted in the meantime
                raise EventNotFound()
            raise InsufficientSeats(tickets, available)

    def list_for_user(self, user: User) -> list[Booking]:
        """The user's own bookings (confirmed and cancelled), newest first.
        Only rows owned by `user` are ever returned. Events are eager-loaded
        so the list costs a fixed number of queries however many bookings
        the user has (no N+1).
        """
        # Newest first; id breaks ties between bookings made in the same instant.
        query = (
            select(Booking)
            .where(Booking.user_id == user.id)
            .options(selectinload(Booking.event))  # one extra query, not one per booking
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self.db.scalars(query))

class BookingAlreadyCancelled(Exception):
    """The booking was cancelled before; seats must not be returned twice."""