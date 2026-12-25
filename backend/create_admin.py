"""Create or promote a single owner/admin account in PostgreSQL.

Usage (from project root in PowerShell):
    .\\.venv\\Scripts\\python.exe -m backend.create_admin

Prompts securely using getpass so passwords are never echoed or saved in shell history.
"""

from __future__ import annotations

import getpass
import uuid

from sqlalchemy import func, select

from backend.database import Base, SessionLocal, engine
from backend.models import User
from backend.security import hash_password


def main() -> None:
    Base.metadata.create_all(bind=engine)

    email = input("Owner/Admin Email: ").strip().lower()
    if "@" not in email or "." not in email:
        raise SystemExit("Error: Please enter a valid email address.")

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(func.lower(User.email) == email))
        if existing:
            choice = input(
                f"Account '{email}' already exists (role={existing.role}). "
                "Promote to admin? [y/N]: "
            ).strip().lower()
            if choice != "y":
                print("Cancelled.")
                return
            existing.role = "admin"
            reset_pw = input("Update password too? [y/N]: ").strip().lower()
            if reset_pw == "y":
                pw = getpass.getpass("New Password (min 8 chars): ")
                if len(pw) < 8:
                    raise SystemExit("Error: Password must be at least 8 characters.")
                existing.password_hash = hash_password(pw)
            db.commit()
            print(f"Done! '{email}' is now an admin account. Sign in from the normal Sign in button.")
            return

        name = input("Owner Name [Store Owner]: ").strip() or "Store Owner"
        phone = input("Phone Number [Not provided]: ").strip() or "Not provided"
        pw = getpass.getpass("Password (min 8 chars): ")
        confirm = getpass.getpass("Confirm Password: ")
        if len(pw) < 8:
            raise SystemExit("Error: Password must be at least 8 characters.")
        if pw != confirm:
            raise SystemExit("Error: Passwords do not match.")

        user = User(
            id=f"usr-admin-{uuid.uuid4().hex[:8]}",
            name=name,
            email=email,
            phone=phone,
            password_hash=hash_password(pw),
            role="admin",
        )
        db.add(user)
        db.commit()
        print(f"Done! Created admin account '{email}'. Sign in from the normal Sign in button.")


if __name__ == "__main__":
    main()
