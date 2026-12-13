"""Request/response models for bookings."""
from datetime import datetime
from pydantic import BaseModel, Field, StrictInt

MAX_TICKETS_PER_BOOKING = 1_000_000

class BookRequest(BaseModel):
    """Body for POST /api/events/{id}/book.

    StrictInt rejects "2", 2.0 and true instead of silently coercing them;
    the real upper limit is the seats available (checked in the service).
    """
    tickets: StrictInt = Field(ge=1, le=MAX_TICKETS_PER_BOOKING)


class BookingOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str

class EventSummary(BaseModel):
    """The slice of an event the "My Bookings" page needs."""
    model_config = {"from_attributes": True}

    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime


class BookingDetailOut(BookingOut):
    """A booking together with its event, for GET /api/bookings/me."""
    event: EventSummary
    can_cancel: bool