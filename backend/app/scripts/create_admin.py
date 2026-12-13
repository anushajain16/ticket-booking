"""Create an admin user.

Admins can never be created through the public API (registration always
gives the "user" role), so they are seeded from the server with this script:

    python -m scripts.create_admin --name "Admin" --email admin@example.com

The password is prompted for (hidden) unless --password is given.
"""
import argparse
import getpass
import sys

from pydantic import ValidationError

from app.database import Base, SessionLocal
from app.schemas.auth import RegisterRequest
from app.services.auth_service import AuthService, EmailAlreadyRegistered


def main(argv=None, session_factory=SessionLocal, ask_password=getpass.getpass) -> int:
    """Returns a process exit code: 0 on success, 1 on a user error."""
    parser = argparse.ArgumentParser(description="Create an admin user.")
    parser.add_argument("--name", required=True)
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", help="omit to be prompted (recommended)")
    args = parser.parse_args(argv)

    password = args.password or ask_password()

    # Same rules as public registration: valid email, password 8-72 bytes.
    try:
        data = RegisterRequest(name=args.name, email=args.email, password=password)
    except ValidationError as error:
        problem = error.errors()[0]
        print(f"Invalid {problem['loc'][0]}: {problem['msg']}", file=sys.stderr)
        return 1

    db = session_factory()
    try:
        Base.metadata.create_all(bind=db.get_bind())  # safe on a fresh database
        admin = AuthService(db).create_admin(data.name, data.email, data.password)
        print(f"Created admin {admin.email} (id {admin.id})")
        return 0
    except EmailAlreadyRegistered:
        print(f"Error: {data.email} is already registered.", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())