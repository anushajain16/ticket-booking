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