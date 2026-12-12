
import json
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Cookie, HTTPException, Response
from pydantic import BaseModel

from app.config import SESSION_RETENTION_HOURS
from app.routers.session import SESSION_COOKIE_NAME, COOKIE_SECURE
from app.services.auth_service import (
    create_user,
    authenticate_user,
    get_user_by_id,
)
from app.services.session_service import get_or_create_session
from app.services.storage_service import (
    get_session_path,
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
    session_id, _ = get_or_create_session(existing_session_id)
    session_path = get_session_path(session_id)
    session_file = session_path / "session.json"

    with open(session_file, "r", encoding="utf-8") as file:
        session_data = json.load(file)

    # Do not reuse a session already associated with another account.
    existing_user_id = session_data.get("user_id")
    if existing_user_id is not None and existing_user_id != user["id"]:
        session_id, _ = get_or_create_session()
        session_path = get_session_path(session_id)
        session_file = session_path / "session.json"

        with open(session_file, "r", encoding="utf-8") as file:
            session_data = json.load(file)

    session_data["user_id"] = user["id"]
    session_data["user_name"] = user["name"]
    session_data["user_email"] = user["email"]
    session_data["last_active"] = datetime.now(timezone.utc).isoformat()

    with open(session_file, "w", encoding="utf-8") as file:
        json.dump(session_data, file, indent=4)

    return session_id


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
        raise HTTPException(status_code=400, detail=str(exc))

    new_session_id = create_authenticated_session(user, session_id)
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
        raise HTTPException(status_code=400, detail=str(exc))

    user = authenticate_user(email, data.password)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    new_session_id = create_authenticated_session(user, session_id)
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
        raise HTTPException(status_code=401, detail="Not authenticated.")

    valid_session_id, _ = get_or_create_session(session_id)
    session_path = get_session_path(valid_session_id)

    if session_path is None:
        raise HTTPException(status_code=401, detail="Invalid session.")

    session_file = session_path / "session.json"

    try:
        with open(session_file, "r", encoding="utf-8") as file:
            session_data = json.load(file)
    except (OSError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid session.")

    user_id = session_data.get("user_id")

    if user_id is None:
        raise HTTPException(status_code=401, detail="Not authenticated.")

    user = get_user_by_id(user_id)

    if user is None:
        raise HTTPException(status_code=401, detail="Account not found.")

    set_session_cookie(response, valid_session_id)

    return {"user": user}


@router.post("/auth/logout")
def logout(
    response: Response,
    session_id: str = Cookie(default=None),
):
    if session_id:
        delete_session_storage(session_id)

    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/api",
    )

    return {"message": "Logged out successfully."}
