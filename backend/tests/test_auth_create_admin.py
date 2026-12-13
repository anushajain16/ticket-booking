"""Tests for AuthService.create_admin (used by scripts/create_admin.py)."""
import pytest

from app.security import verify_password
from app.services.auth_service import AuthService, EmailAlreadyRegistered
from tests.helpers import event_payload


def test_create_admin_stores_a_user_with_the_admin_role(db_session):
    admin = AuthService(db_session).create_admin("Root", "root@example.com", "supersecret1")

    assert admin.id is not None
    assert admin.role == "admin"
    assert admin.name == "Root"
    assert admin.hashed_password != "supersecret1"
    assert verify_password("supersecret1", admin.hashed_password)


def test_create_admin_normalises_the_email(db_session):
    admin = AuthService(db_session).create_admin("Root", "Root@Example.COM", "supersecret1")
    assert admin.email == "root@example.com"


def test_created_admin_can_log_in_and_manage_events(client, db_session):
    AuthService(db_session).create_admin("Root", "root@example.com", "supersecret1")
    token = client.post("/api/auth/login", json={"email": "root@example.com", "password": "supersecret1"})
    headers = {"Authorization": "Bearer " + token.json()["access_token"]}

    response = client.post("/api/events", json=event_payload(), headers=headers)

    assert response.status_code == 201


def test_create_admin_rejects_a_duplicate_email(db_session):
    service = AuthService(db_session)
    service.create_admin("Root", "root@example.com", "supersecret1")
    with pytest.raises(EmailAlreadyRegistered):
        service.create_admin("Other", "ROOT@example.com", "supersecret2")


def test_create_admin_rejects_an_email_already_used_by_a_regular_user(db_session):
    service = AuthService(db_session)
    service.register("Alice", "alice@example.com", "secret123")
    with pytest.raises(EmailAlreadyRegistered):
        service.create_admin("Alice Admin", "alice@example.com", "supersecret1")