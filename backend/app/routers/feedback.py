"""Feedback submission API."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Cookie, HTTPException
from pydantic import BaseModel, Field

from app.database import SessionLocal
from app.models import Feedback, Session
from app.routers.session import SESSION_COOKIE_NAME
from app.services.session_service import update_session_activity


router = APIRouter()


class FeedbackRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    category: Literal[
        "General",
        "Bug Report",
        "Feature Request",
        "Suggestion"
    ]
    message: str = Field(min_length=1, max_length=2000)


@router.post("/feedback")
def submit_feedback(
    data: FeedbackRequest,
    session_id: str = Cookie(
        default=None,
        alias=SESSION_COOKIE_NAME
    ),
):
    if not session_id:
        raise HTTPException(
            status_code=401,
            detail="Please log in to submit feedback."
        )

    try:
        UUID(session_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid session."
        )

    if not update_session_activity(session_id):
        raise HTTPException(
            status_code=401,
            detail="Session expired. Please log in again."
        )

    message = data.message.strip()

    if not message:
        raise HTTPException(
            status_code=422,
            detail="Feedback message cannot be empty."
        )

    db = SessionLocal()

    try:
        user_session = db.get(Session, session_id)

        if user_session is None or user_session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Please log in to submit feedback."
            )

        feedback = Feedback(
            user_id=user_session.user_id,
            rating=data.rating,
            category=data.category,
            message=message,
        )

        db.add(feedback)
        db.commit()
        db.refresh(feedback)

        return {
            "message": "Thank you! Your feedback has been submitted.",
            "feedback_id": feedback.id,
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()
