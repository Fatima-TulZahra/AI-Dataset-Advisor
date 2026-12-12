"""Safely migrate existing SQLite users to Supabase PostgreSQL."""

import sqlite3
from datetime import datetime

from sqlalchemy import text

from app.services.auth_service import AUTH_DB
from app.database import SessionLocal
from app.models import User


def migrate_users():
    # Check whether the old SQLite database exists.
    if not AUTH_DB.exists():
        print("SQLite database not found.")
        return

    # Read existing users from SQLite.
    connection = sqlite3.connect(AUTH_DB)
    connection.row_factory = sqlite3.Row

    try:
        users = connection.execute(
            "SELECT * FROM users ORDER BY id"
        ).fetchall()
    finally:
        connection.close()

    if not users:
        print("No users found in SQLite.")
        return

    db = SessionLocal()

    try:
        for old_user in users:
            existing_id = db.get(User, old_user["id"])

            existing_email = (
                db.query(User)
                .filter(User.email == old_user["email"])
                .first()
            )

            if existing_id or existing_email:
                raise ValueError(
                    f"User ID {old_user['id']} or email "
                    "already exists in PostgreSQL. Migration stopped."
                )

            user = User(
                id=old_user["id"],
                name=old_user["name"],
                email=old_user["email"],
                password_hash=old_user["password_hash"],
                salt=old_user["salt"],
                created_at=datetime.fromisoformat(
                    old_user["created_at"]
                )
            )

            db.add(user)

        # Save all users.
        db.flush()

        # Synchronize PostgreSQL's auto-increment ID sequence.
        db.execute(
            text("""
                SELECT setval(
                    pg_get_serial_sequence('users', 'id'),
                    (SELECT MAX(id) FROM users)
                )
            """)
        )

        db.commit()

        print(f"Successfully migrated {len(users)} user(s).")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    migrate_users()