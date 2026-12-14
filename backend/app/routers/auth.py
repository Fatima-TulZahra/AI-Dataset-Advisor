"""Authentication routes using PostgreSQL."""

import json
import re
import shutil
from datetime import datetime, timezone, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Cookie, HTTPException, Response
from pydantic import BaseModel

from app.config import SESSION_RETENTION_HOURS
from app.database import SessionLocal
from app.models import Session, Dataset
from app.routers.session import SESSION_COOKIE_NAME, COOKIE_SECURE
from app.services.auth_service import (
    create_user,
    authenticate_user,
    get_user_by_id,
)
from app.services.session_service import (
    update_session_activity,
    ensure_utc,
)
from app.services.storage_service import (
    get_session_path,
    create_session_storage,
    delete_session_storage,
)


router = APIRouter()


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


def validate_email(email):
    email = email.strip().lower()
    pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

    if len(email) > 254 or not re.match(pattern, email):
        raise ValueError("Enter a valid email address.")

    return email


def create_authenticated_session(user, existing_session_id=None):
    """
    Create a fresh authenticated session.

    Preserve datasets when the previous session is anonymous
    or already belongs to the same user.
    """

    now = datetime.now(timezone.utc)
    new_session_id = str(uuid4())

    db = SessionLocal()

    old_session_path = None
    new_session_path = None
    storage_moved = False
    storage_created = False
    expired_storage_id = None

    try:
        old_session = None

        # Validate the existing session ID before querying.
        if existing_session_id:
            try:
                UUID(str(existing_session_id))
                old_session = db.get(Session, existing_session_id)
            except (ValueError, TypeError, AttributeError):
                old_session = None

        preserve_existing_data = False

        if old_session is not None:
            if ensure_utc(old_session.expires_at) <= now:
                expired_storage_id = str(old_session.id)
                db.delete(old_session)
                old_session = None

            elif (
                old_session.user_id is None
                or old_session.user_id == user["id"]
            ):
                preserve_existing_data = True

        # Create a completely new session ID.
        new_session = Session(
            id=new_session_id,
            user_id=user["id"],
            created_at=now,
            last_active=now,
            expires_at=now + timedelta(
                hours=SESSION_RETENTION_HOURS
            )
        )

        db.add(new_session)
        db.flush()

        # Transfer dataset ownership without changing Supabase paths.
        if preserve_existing_data:
            datasets = (
                db.query(Dataset)
                .filter(
                    Dataset.session_id == old_session.id
                )
                .all()
            )

            for dataset in datasets:
                dataset.session_id = new_session_id
                dataset.user_id = user["id"]

            old_session_path = get_session_path(
                str(old_session.id)
            )

        # Prepare the new local session directory.
        new_session_path = get_session_path(new_session_id)

        if new_session_path is None:
            raise ValueError("Invalid new session ID.")

        if (
            old_session_path is not None
            and old_session_path.is_dir()
        ):
            if new_session_path.exists():
                raise FileExistsError(
                    "New session storage already exists."
                )

            shutil.move(
                str(old_session_path),
                str(new_session_path)
            )

            storage_moved = True

        else:
            create_session_storage(new_session_id)
            storage_created = True

        # Update local session metadata.
        session_file = new_session_path / "session.json"

        session_data = {}

        if session_file.exists():
            with open(
                session_file,
                "r",
                encoding="utf-8"
            ) as file:
                session_data = json.load(file)

        session_data["user_id"] = user["id"]
        session_data["user_name"] = user["name"]
        session_data["user_email"] = user["email"]
        session_data["last_active"] = now.isoformat()

        with open(
            session_file,
            "w",
            encoding="utf-8"
        ) as file:
            json.dump(session_data, file, indent=4)

        # Delete the old session only after datasets are reassigned.
        if preserve_existing_data:
            db.delete(old_session)

        db.commit()

    except Exception:
        db.rollback()

        # Restore local storage if the database operation fails.
        if storage_moved:
            if (
                new_session_path is not None
                and new_session_path.exists()
                and old_session_path is not None
            ):
                shutil.move(
                    str(new_session_path),
                    str(old_session_path)
                )

        elif storage_created:
            delete_session_storage(new_session_id)

        raise

    finally:
        db.close()

    # Remove expired session storage after successful DB commit.
    if expired_storage_id:
        delete_session_storage(expired_storage_id)

    return new_session_id


def set_session_cookie(response, session_id):
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        max_age=SESSION_RETENTION_HOURS * 60 * 60,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/api",
    )


@router.post("/auth/register")
def register(
    data: RegisterRequest,
    response: Response,
    session_id: str = Cookie(default=None),
):
    try:
        email = validate_email(data.email)
        user = create_user(data.name, email, data.password)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    new_session_id = create_authenticated_session(
        user,
        session_id
    )

    set_session_cookie(response, new_session_id)

    return {
        "user": user,
        "message": "Account created successfully.",
    }


@router.post("/auth/login")
def login(
    data: LoginRequest,
    response: Response,
    session_id: str = Cookie(default=None),
):
    try:
        email = validate_email(data.email)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    user = authenticate_user(email, data.password)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    new_session_id = create_authenticated_session(
        user,
        session_id
    )

    set_session_cookie(response, new_session_id)

    return {
        "user": user,
        "message": "Login successful.",
    }


@router.get("/auth/me")
def current_user(
    response: Response,
    session_id: str = Cookie(default=None),
):
    if not session_id:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated."
        )

    if not update_session_activity(session_id):
        raise HTTPException(
            status_code=401,
            detail="Invalid session."
        )

    db = SessionLocal()

    try:
        session = db.get(Session, session_id)

        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Not authenticated.",
            )

        user_id = session.user_id

    finally:
        db.close()

    user = get_user_by_id(user_id)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Account not found."
        )

    set_session_cookie(response, session_id)

    return {"user": user}


@router.post("/auth/logout")
def logout(
    response: Response,
    session_id: str = Cookie(default=None),
):
    if session_id:
        db = SessionLocal()

        try:
            session = db.get(Session, session_id)

            if session is not None:
                db.delete(session)
                db.commit()

        except Exception:
            db.rollback()
            raise

        finally:
            db.close()

        delete_session_storage(session_id)

    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/api",
    )

    return {"message": "Logged out successfully."}



# import json
# import re
# from datetime import datetime, timezone

# from fastapi import APIRouter, Cookie, HTTPException, Response
# from pydantic import BaseModel

# from app.config import SESSION_RETENTION_HOURS
# from app.routers.session import SESSION_COOKIE_NAME, COOKIE_SECURE
# from app.services.auth_service import (
#     create_user,
#     authenticate_user,
#     get_user_by_id,
# )
# from app.services.session_service import get_or_create_session
# from app.services.storage_service import (
#     get_session_path,
#     delete_session_storage,
# )

# router = APIRouter()


# class RegisterRequest(BaseModel):
#     name: str
#     email: str
#     password: str


# class LoginRequest(BaseModel):
#     email: str
#     password: str


# def validate_email(email):
#     email = email.strip().lower()
#     pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

#     if len(email) > 254 or not re.match(pattern, email):
#         raise ValueError("Enter a valid email address.")

#     return email


# def create_authenticated_session(user, existing_session_id=None):
#     session_id, _ = get_or_create_session(existing_session_id)
#     session_path = get_session_path(session_id)
#     session_file = session_path / "session.json"

#     with open(session_file, "r", encoding="utf-8") as file:
#         session_data = json.load(file)

#     # Do not reuse a session already associated with another account.
#     existing_user_id = session_data.get("user_id")
#     if existing_user_id is not None and existing_user_id != user["id"]:
#         session_id, _ = get_or_create_session()
#         session_path = get_session_path(session_id)
#         session_file = session_path / "session.json"

#         with open(session_file, "r", encoding="utf-8") as file:
#             session_data = json.load(file)

#     session_data["user_id"] = user["id"]
#     session_data["user_name"] = user["name"]
#     session_data["user_email"] = user["email"]
#     session_data["last_active"] = datetime.now(timezone.utc).isoformat()

#     with open(session_file, "w", encoding="utf-8") as file:
#         json.dump(session_data, file, indent=4)

#     return session_id


# def set_session_cookie(response, session_id):
#     response.set_cookie(
#         key=SESSION_COOKIE_NAME,
#         value=session_id,
#         max_age=SESSION_RETENTION_HOURS * 60 * 60,
#         httponly=True,
#         samesite="lax",
#         secure=COOKIE_SECURE,
#         path="/api",
#     )


# @router.post("/auth/register")
# def register(
#     data: RegisterRequest,
#     response: Response,
#     session_id: str = Cookie(default=None),
# ):
#     try:
#         email = validate_email(data.email)
#         user = create_user(data.name, email, data.password)
#     except ValueError as exc:
#         raise HTTPException(status_code=400, detail=str(exc))

#     new_session_id = create_authenticated_session(user, session_id)
#     set_session_cookie(response, new_session_id)

#     return {
#         "user": user,
#         "message": "Account created successfully.",
#     }


# @router.post("/auth/login")
# def login(
#     data: LoginRequest,
#     response: Response,
#     session_id: str = Cookie(default=None),
# ):
#     try:
#         email = validate_email(data.email)
#     except ValueError as exc:
#         raise HTTPException(status_code=400, detail=str(exc))

#     user = authenticate_user(email, data.password)

#     if user is None:
#         raise HTTPException(
#             status_code=401,
#             detail="Invalid email or password.",
#         )

#     new_session_id = create_authenticated_session(user, session_id)
#     set_session_cookie(response, new_session_id)

#     return {
#         "user": user,
#         "message": "Login successful.",
#     }


# @router.get("/auth/me")
# def current_user(
#     response: Response,
#     session_id: str = Cookie(default=None),
# ):
#     if not session_id:
#         raise HTTPException(status_code=401, detail="Not authenticated.")

#     valid_session_id, _ = get_or_create_session(session_id)
#     session_path = get_session_path(valid_session_id)

#     if session_path is None:
#         raise HTTPException(status_code=401, detail="Invalid session.")

#     session_file = session_path / "session.json"

#     try:
#         with open(session_file, "r", encoding="utf-8") as file:
#             session_data = json.load(file)
#     except (OSError, ValueError):
#         raise HTTPException(status_code=401, detail="Invalid session.")

#     user_id = session_data.get("user_id")

#     if user_id is None:
#         raise HTTPException(status_code=401, detail="Not authenticated.")

#     user = get_user_by_id(user_id)

#     if user is None:
#         raise HTTPException(status_code=401, detail="Account not found.")

#     set_session_cookie(response, valid_session_id)

#     return {"user": user}


# @router.post("/auth/logout")
# def logout(
#     response: Response,
#     session_id: str = Cookie(default=None),
# ):
#     if session_id:
#         delete_session_storage(session_id)

#     response.delete_cookie(
#         key=SESSION_COOKIE_NAME,
#         path="/api",
#     )

#     return {"message": "Logged out successfully."}