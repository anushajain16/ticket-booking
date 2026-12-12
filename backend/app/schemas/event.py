"""Request/response models for events."""
from datetime import datetime
from decimal import Decimal

from typing import Annotated, Literal
from pydantic import BaseModel, BeforeValidator, Field, field_validator , ConfigDict, StrictInt

MAX_SEATS_PER_REQUEST = 1_000_000

# Category accepted case-insensitively ("Sports" -> "sports"), then validated.
Category = Annotated[
    Literal["concert", "conference", "sports", "theatre"],
    BeforeValidator(lambda v: v.lower() if isinstance(v, str) else v),
]


class EventCreate(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=50)
    starts_at: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    seats_available: int = Field(ge=0)

    @field_validator("code")
    @classmethod
    def normalise_code(cls, value: str) -> str:
        # "con-001", " CON-001 " and "CON-001" must all count as the same code
        return value.strip().upper()

    @field_validator("category")
    @classmethod
    def normalise_category(cls, value: str) -> str:
        return value.strip().lower()


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: float
    seats_available: int

class AddSeatsRequest(BaseModel):
    """Body for POST /api/events/{id}/add-seats.

    StrictInt rejects "5", 5.0 and true instead of silently coercing them.
    The upper bound is a sanity limit against typos (and integer overflow).
    """
    seats: StrictInt = Field(ge=1, le=MAX_SEATS_PER_REQUEST)