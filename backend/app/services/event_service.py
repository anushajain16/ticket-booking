"""Business logic for managing events.

No HTTP concerns here: domain exceptions are raised and the router maps
them to status codes.
"""
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Event
from app.schemas.event import EventCreate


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