"""Tests for token-protected access, using GET /api/auth/me."""
from datetime import datetime, timedelta, timezone

import jwt

from app import config


def login_token(client) -> str:
    creds = {"email": "alice@example.com", "password": "secret123"}
    client.post("/api/auth/register", json={"name": "Alice", **creds})
    return client.post("/api/auth/login", json=creds).json()["access_token"]


def test_me_returns_current_user_with_valid_token(client):
    token = login_token(client)

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["email"] == "alice@example.com"


def test_me_rejects_missing_token(client):
    assert client.get("/api/auth/me").status_code == 401


def test_me_rejects_garbage_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer not.a.token"})

    assert response.status_code == 401


def test_me_rejects_expired_token(client):
    login_token(client)
    expired = jwt.encode(
        {"sub": "1", "role": "user", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        config.SECRET_KEY,
        algorithm=config.ALGORITHM,
    )

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401