from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import User
from app.schemas.booking import BookingOut, BookRequest, BookingDetailOut
from app.services.booking_service import BookingService, InsufficientSeats,EventAlreadyStarted, BookingNotFound, BookingAlreadyCancelled
from app.services.event_service import EventNotFound

router = APIRouter(prefix="/api", tags=["bookings"])


@router.post("/events/{event_id}/book", response_model=BookingOut, status_code=201)
def book_event(
    event_id: int,
    body: BookRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return BookingService(db).book(user, event_id, body.tickets)
    except EventNotFound:
        raise HTTPException(404, "Event not found")
    except EventAlreadyStarted:
        raise HTTPException(409, "Event has already started")
    except InsufficientSeats as exc:
        raise HTTPException(409, str(exc))

@router.get("/bookings/me", response_model=list[BookingDetailOut])
def my_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return BookingService(db).list_for_user(user)

@router.post("/bookings/{booking_id}/cancel", response_model=BookingDetailOut)
def cancel_booking(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        return BookingService(db).cancel(user, booking_id)
    except BookingNotFound:
        raise HTTPException(404, "Booking not found")
    except BookingAlreadyCancelled:
        raise HTTPException(409, "Booking is already cancelled")
    except EventAlreadyStarted:
        raise HTTPException(409, "Event has already started")