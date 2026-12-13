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

    def register(self, name: str, email: str, password: str) -> User:
        if self._find_by_email(email):
            raise EmailAlreadyRegistered(email)

        user = User(
            name=name,
            email=email,
            hashed_password=hash_password(password),
            role="user",  # admins are never created through public registration
        )
        self.db.add(user)
        try:
            self.db.commit()
        except IntegrityError:
            # Two simultaneous requests passed the check above; the DB constraint caught it
            self.db.rollback()
            raise EmailAlreadyRegistered(email)
        self.db.refresh(user)
        return user

    def create_admin(self, name, email, password) -> User:
        user = User(name=name, email=email.lower(), hashed_password=hash_password(password), role="admin")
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