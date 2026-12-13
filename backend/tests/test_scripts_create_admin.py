"""Tests for scripts/create_admin.py (the command-line wrapper)."""
from sqlalchemy import func, select

from app.models import User
from app.security import verify_password
from app.scripts.create_admin import main


def run(db_session, *argv, ask_password=None):
    """Run the script against the test database."""
    return main(list(argv), session_factory=lambda: db_session,
                ask_password=ask_password or (lambda: "from-the-prompt1"))


def user_count(db_session):
    return db_session.scalar(select(func.count()).select_from(User))


# --- Cycle 2: command-line wrapper ----------------------------------------------

def test_script_creates_an_admin_and_reports_success(db_session, capsys):
    code = run(db_session, "--name", "Root", "--email", "root@example.com", "--password", "supersecret1")

    assert code == 0
    admin = db_session.scalar(select(User).where(User.email == "root@example.com"))
    assert admin.role == "admin"
    out = capsys.readouterr().out
    assert "root@example.com" in out
    assert "supersecret1" not in out  # never echo the password


def test_script_prompts_for_the_password_when_it_is_not_given(db_session):
    code = run(db_session, "--name", "Root", "--email", "root@example.com",
               ask_password=lambda: "typed-at-prompt1")

    assert code == 0
    admin = db_session.scalar(select(User).where(User.email == "root@example.com"))
    assert verify_password("typed-at-prompt1", admin.hashed_password)


def test_script_fails_cleanly_for_a_duplicate_email(db_session, capsys):
    run(db_session, "--name", "Root", "--email", "root@example.com", "--password", "supersecret1")

    code = run(db_session, "--name", "Again", "--email", "root@example.com", "--password", "supersecret2")

    assert code == 1
    assert "already" in capsys.readouterr().err.lower()
    assert user_count(db_session) == 1


def test_script_rejects_a_short_password(db_session, capsys):
    code = run(db_session, "--name", "Root", "--email", "root@example.com", "--password", "short")

    assert code == 1
    assert "password" in capsys.readouterr().err.lower()
    assert user_count(db_session) == 0


def test_script_rejects_an_invalid_email(db_session, capsys):
    code = run(db_session, "--name", "Root", "--email", "not-an-email", "--password", "supersecret1")

    assert code == 1
    assert "email" in capsys.readouterr().err.lower()
    assert user_count(db_session) == 0