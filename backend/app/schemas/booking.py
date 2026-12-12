"""Request/response models for bookings."""
from datetime import datetime

from pydantic import BaseModel


class BookRequest(BaseModel):
    """Body for POST /api/events/{id}/book."""
    tickets: int


class BookingOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str