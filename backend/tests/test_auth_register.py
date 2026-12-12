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