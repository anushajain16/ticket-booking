"""Event endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import require_admin
from app.models import Event
from app.schemas.event import EventCreate, EventOut

router = APIRouter()


@router.post("", response_model=EventOut, status_code=201, dependencies=[Depends(require_admin)])
def create_event(payload: EventCreate, db: Session = Depends(get_db)):
    if db.query(Event).filter(Event.code == payload.code).first():
        raise HTTPException(409, "An event with this code already exists")
    event = Event(**payload.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return event