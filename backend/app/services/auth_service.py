"""PostgreSQL-based authentication service."""

import hashlib
import hmac
import secrets

from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.models import User


HASH_NAME = "sha256"
ITERATIONS = 310_000
SALT_BYTES = 16


def hash_password(password, salt):
    return hashlib.pbkdf2_hmac(
        HASH_NAME,
        password.encode("utf-8"),
        bytes.fromhex(salt),
        ITERATIONS
    ).hex()


def create_user(name, email, password):
    name = name.strip()
    email = email.strip().lower()

    if not name:
        raise ValueError("Name is required.")

    if len(name) > 100:
        raise ValueError("Name is too long.")

    if len(email) > 254 or "@" not in email:
        raise ValueError("Enter a valid email address.")

    if len(password) < 8:
        raise ValueError("Password must contain at least 8 characters.")

    if len(password) > 128:
        raise ValueError("Password is too long.")

    salt = secrets.token_bytes(SALT_BYTES).hex()
    password_hash = hash_password(password, salt)

    db = SessionLocal()

    try:
        user = User(
            name=name,
            email=email,
            password_hash=password_hash,
            salt=salt
        )

        db.add(user)
        db.commit()
        db.refresh(user)

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }

    except IntegrityError:
        db.rollback()
        raise ValueError(
            "An account with this email already exists."
        )

    finally:
        db.close()


def authenticate_user(email, password):
    email = email.strip().lower()

    db = SessionLocal()

    try:
        user = (
            db.query(User)
            .filter(User.email == email)
            .first()
        )

        if user is None:
            return None

        supplied_hash = hash_password(
            password,
            user.salt
        )

        if not hmac.compare_digest(
            supplied_hash,
            user.password_hash
        ):
            return None

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }

    finally:
        db.close()


def get_user_by_id(user_id):
    db = SessionLocal()

    try:
        user = db.get(User, user_id)

        if user is None:
            return None

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }

    finally:
        db.close()

# import hashlib
# import hmac
# import secrets
# import sqlite3

# from datetime import datetime, timezone
# from pathlib import Path

# from app.config import STORAGE_DIR


# AUTH_DB = STORAGE_DIR / "accounts.db"

# HASH_NAME = "sha256"
# ITERATIONS = 310_000
# SALT_BYTES = 16


# def get_connection():
#     AUTH_DB.parent.mkdir(parents=True, exist_ok=True)

#     connection = sqlite3.connect(AUTH_DB)
#     connection.row_factory = sqlite3.Row

#     return connection


# def initialize_auth_database():
#     with get_connection() as connection:
#         connection.execute("""
#             CREATE TABLE IF NOT EXISTS users (
#                 id INTEGER PRIMARY KEY AUTOINCREMENT,
#                 name TEXT NOT NULL,
#                 email TEXT NOT NULL UNIQUE,
#                 password_hash TEXT NOT NULL,
#                 salt TEXT NOT NULL,
#                 created_at TEXT NOT NULL
#             )
#         """)


# def hash_password(password, salt):
#     return hashlib.pbkdf2_hmac(
#         HASH_NAME,
#         password.encode("utf-8"),
#         bytes.fromhex(salt),
#         ITERATIONS
#     ).hex()


# def create_user(name, email, password):
#     initialize_auth_database()

#     name = name.strip()
#     email = email.strip().lower()

#     if not name:
#         raise ValueError("Name is required.")

#     if len(name) > 100:
#         raise ValueError("Name is too long.")

#     if len(email) > 254 or "@" not in email:
#         raise ValueError("Enter a valid email address.")

#     if len(password) < 8:
#         raise ValueError("Password must contain at least 8 characters.")

#     if len(password) > 128:
#         raise ValueError("Password is too long.")

#     salt = secrets.token_bytes(SALT_BYTES).hex()
#     password_hash = hash_password(password, salt)

#     try:
#         with get_connection() as connection:
#             cursor = connection.execute(
#                 """
#                 INSERT INTO users (
#                     name, email, password_hash, salt, created_at
#                 )
#                 VALUES (?, ?, ?, ?, ?)
#                 """,
#                 (
#                     name,
#                     email,
#                     password_hash,
#                     salt,
#                     datetime.now(timezone.utc).isoformat()
#                 )
#             )

#             return {
#                 "id": cursor.lastrowid,
#                 "name": name,
#                 "email": email
#             }

#     except sqlite3.IntegrityError:
#         raise ValueError("An account with this email already exists.")


# def authenticate_user(email, password):
#     initialize_auth_database()

#     email = email.strip().lower()

#     with get_connection() as connection:
#         user = connection.execute(
#             "SELECT * FROM users WHERE email = ?",
#             (email,)
#         ).fetchone()

#     if user is None:
#         return None

#     supplied_hash = hash_password(password, user["salt"])

#     if not hmac.compare_digest(
#         supplied_hash,
#         user["password_hash"]
#     ):
#         return None

#     return {
#         "id": user["id"],
#         "name": user["name"],
#         "email": user["email"]
#     }


# def get_user_by_id(user_id):
#     initialize_auth_database()

#     with get_connection() as connection:
#         user = connection.execute(
#             "SELECT id, name, email FROM users WHERE id = ?",
#             (user_id,)
#         ).fetchone()

#     return dict(user) if user else None

