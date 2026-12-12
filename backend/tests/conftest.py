"""Shared fixtures: an isolated in-memory DB per test and an HTTP client."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def db_session():
    # Tests use a throwaway in-memory DB; the real app uses a file/Postgres DB.
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

@pytest.fixture()
def auth_headers(client):
    """Register + log in a regular user; return headers ready to send."""
    creds = {"email": "alice@example.com", "password": "secret123"}
    client.post("/api/auth/register", json={"name": "Alice", **creds})
    token = client.post("/api/auth/login", json=creds).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture()
def admin_headers(db_session):
    """Insert an admin directly (public registration can never create one)."""
    from app.models import User
    from app.security import create_access_token, hash_password

    admin = User(
        name="Admin", email="admin@example.com",
        hashed_password=hash_password("admin-pass-123"), role="admin",
    )
    db_session.add(admin)
    db_session.commit()
    return {"Authorization": f"Bearer {create_access_token(admin.id, admin.role)}"}