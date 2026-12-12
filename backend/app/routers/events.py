"""Event endpoints. Thin HTTP layer; logic lives in EventService."""
from fastapi import APIRouter, Depends, HTTPException, status, Response, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_admin, get_current_user
from app.services.event_service import EventCodeAlreadyExists, EventService , EventNotFound, EventHasBookings
from typing import Annotated
from app.schemas.event import EventCreate, EventOut, AddSeatsRequest
from app.schemas.event_search import EventSearchCriteria

router = APIRouter()

def get_event_service(db: Session = Depends(get_db)) -> EventService:
    return EventService(db)

@router.post(
    "",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def create_event(payload: EventCreate, service: EventService = Depends(get_event_service)):
    try:
        return service.create(payload)
    except EventCodeAlreadyExists:
        raise HTTPException(status.HTTP_409_CONFLICT, "An event with this code already exists")

@router.get("", response_model=list[EventOut], dependencies=[Depends(get_current_user)])
def list_events(service: EventService = Depends(get_event_service)):
    return service.list_upcoming()

@router.put("/{event_id}", response_model=EventOut, dependencies=[Depends(require_admin)])
def update_event(
    event_id: int, payload: EventCreate, service: EventService = Depends(get_event_service)
):
    try:
        return service.update(event_id, payload)
    except EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    except EventCodeAlreadyExists:
        raise HTTPException(status.HTTP_409_CONFLICT, "An event with this code already exists")

@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)],
)
def delete_event(event_id: int, service: EventService = Depends(get_event_service)):
    try:
        service.delete(event_id)
    except EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    except EventHasBookings:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Event has bookings and cannot be deleted"
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get("/search", response_model=list[EventOut], dependencies=[Depends(get_current_user)])
def search_events(criteria: Annotated[EventSearchCriteria, Query()], db: Session = Depends(get_db)):
    return EventService(db).search(criteria)

@router.post("/{event_id}/add-seats", response_model=EventOut, dependencies=[Depends(require_admin)])
def add_seats(event_id: int, body: AddSeatsRequest, db: Session = Depends(get_db)):
    try: return EventService(db).add_seats(event_id, body.seats)
    except EventNotFound: raise HTTPException(404, "Event not found")