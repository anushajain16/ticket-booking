"""Business logic for managing events.

No HTTP concerns here: domain exceptions are raised and the router maps
them to status codes.
"""
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Event
from app.schemas.event import EventCreate
from datetime import datetime, timezone

class EventCodeAlreadyExists(Exception):
    """Raised when another event already uses the given code."""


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

    def _code_taken(self, code: str) -> bool:
        return self.db.query(Event).filter(Event.code == code).first() is not None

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