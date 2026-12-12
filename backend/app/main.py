"""FastAPI application entrypoint."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine

# TODO: include routers here as you build them, e.g.
# from app.routers import auth, events, bookings
# app.include_router(auth.router, prefix="/api/auth", tags=["auth"])

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Event Ticket Booking API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite dev server
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}
