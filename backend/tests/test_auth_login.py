"""Tests for POST /api/auth/login."""
from app.security import decode_access_token

CREDENTIALS = {"email": "alice@example.com", "password": "secret123"}


def register_alice(client):
    client.post("/api/auth/register", json={"name": "Alice", **CREDENTIALS})


def test_login_returns_bearer_token_for_valid_credentials(client):
    register_alice(client)

    response = client.post("/api/auth/login", json=CREDENTIALS)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    claims = decode_access_token(body["access_token"])
    assert claims["role"] == "user"


def test_login_rejects_wrong_password(client):
    register_alice(client)

    response = client.post("/api/auth/login", json={**CREDENTIALS, "password": "wrong-pass"})

    assert response.status_code == 401


def test_login_rejects_unknown_email_with_same_message_as_wrong_password(client):
    register_alice(client)
    wrong_password = client.post("/api/auth/login", json={**CREDENTIALS, "password": "wrong-pass"})

    unknown_email = client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "secret123"}
    )

    # Same response for both so attackers cannot discover which emails exist
    assert unknown_email.status_code == 401
    assert unknown_email.json() == wrong_password.json()


def test_login_is_case_insensitive_on_email(client):
    register_alice(client)

    response = client.post("/api/auth/login", json={**CREDENTIALS, "email": "ALICE@example.com"})

    assert response.status_code == 200