"""Tests for POST /api/auth/register."""

VALID_USER = {"name": "Alice", "email": "alice@example.com", "password": "secret123"}


def test_register_creates_user_and_hides_password(client):
    response = client.post("/api/auth/register", json=VALID_USER)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice@example.com"
    assert body["name"] == "Alice"
    assert body["role"] == "user"
    assert "id" in body
    assert "password" not in body
    assert "hashed_password" not in body

def test_register_rejects_duplicate_email(client):
    client.post("/api/auth/register", json=VALID_USER)
    response = client.post("/api/auth/register", json=VALID_USER)
    assert response.status_code == 409
    assert "already" in response.json()["detail"].lower()

def test_register_treats_email_case_insensitively(client):
    client.post("/api/auth/register", json=VALID_USER)
    response = client.post(
        "/api/auth/register", json={**VALID_USER, "email": "ALICE@Example.com"}
    )
    assert response.status_code == 409

def test_register_rejects_short_password(client):
    response = client.post("/api/auth/register", json={**VALID_USER, "password": "short"})
    assert response.status_code == 422

def test_register_rejects_invalid_email(client):
    response = client.post("/api/auth/register", json={**VALID_USER, "email": "not-an-email"})
    assert response.status_code == 422

def test_register_ignores_role_sent_by_client(client):
    response = client.post("/api/auth/register", json={**VALID_USER, "role": "admin"})
    assert response.status_code == 201
    assert response.json()["role"] == "user"