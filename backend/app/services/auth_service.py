"""Business logic for registration and authentication.

Kept free of any HTTP concerns: it raises domain exceptions and the router
decides which status code each one maps to.
"""
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import User
from app.security import create_access_token, hash_password, verify_password

class EmailAlreadyRegistered(Exception):
    """Raised when registering with an email that already exists."""

class InvalidCredentials(Exception):
    """Raised when the email/password pair does not match a user."""

class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def register(self, name, email, password) -> User:
        """Public sign-up. The role is fixed to "user": nobody can make
        themselves an admin through the API."""
        return self._create_user(name, email, password, role="user")

    def create_admin(self, name, email, password) -> User:
        """Trusted, server-side only (scripts/create_admin.py); never exposed over HTTP."""
        return self._create_user(name, email, password, role="admin")

    def _create_user(self, name, email, password, role: str) -> User:
        user = User(name=name, email=email.lower(), hashed_password=hash_password(password), role=role)
        self.db.add(user)
        try: self.db.commit()
        except IntegrityError:
            self.db.rollback(); raise EmailAlreadyRegistered()
        self.db.refresh(user); return user

    def login(self, email: str, password: str) -> str:
        """Return a JWT access token for valid credentials."""
        user = self._find_by_email(email)
        if user is None or not verify_password(password, user.hashed_password):
            raise InvalidCredentials()
        return create_access_token(user.id, user.role)

    def _find_by_email(self, email: str) -> User | None:
        return self.db.query(User).filter(User.email == email).first()