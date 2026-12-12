"""Query-string model for GET /api/events/search."""
from datetime import date
from decimal import Decimal
from typing import Self

from pydantic import BaseModel, Field, model_validator

from app.schemas.event import Category


class EventSearchCriteria(BaseModel):
    """Optional, combinable filters. Cross-field rules live here, so the
    router stays thin and invalid ranges are rejected with a 422."""

    q: str | None = Field(None, description="Partial, case-insensitive event name")
    venue: str | None = Field(None, description="Partial, case-insensitive venue")
    category: Category | None = None
    min_price: Decimal | None = Field(None, ge=0)
    max_price: Decimal | None = Field(None, ge=0)
    date_from: date | None = Field(None, description="First day to include (UTC)")
    date_to: date | None = Field(None, description="Last day to include (UTC)")

    @model_validator(mode="after")
    def check_ranges(self) -> Self:
        if self.min_price is not None and self.max_price is not None and self.min_price > self.max_price:
            raise ValueError("min_price cannot be greater than max_price")
        if self.date_from is not None and self.date_to is not None and self.date_from > self.date_to:
            raise ValueError("date_from cannot be after date_to")
        return self