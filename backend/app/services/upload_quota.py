from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import func, select

from app.models import Dataset, User


DAILY_UPLOAD_LIMIT = 3


def enforce_daily_upload_limit(db, user_id):
    """Lock the account row and enforce its UTC daily upload limit."""

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Please log in to upload datasets."
        )

    user = db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
    )

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Authenticated account not found."
        )

    now = datetime.now(timezone.utc)
    day_start = now.replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    next_day = day_start + timedelta(days=1)

    used = db.scalar(
        select(func.count(Dataset.id)).where(
            Dataset.user_id == user_id,
            Dataset.status == "ready",
            Dataset.created_at >= day_start,
            Dataset.created_at < next_day
        )
    ) or 0

    if used >= DAILY_UPLOAD_LIMIT:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "daily_upload_limit_reached",
                "message": "You have used all 3 uploads for today. Your daily limit resets at 5:00 AM Pakistan time (PKT).",
                "limit": DAILY_UPLOAD_LIMIT,
                "used": used,
                "remaining": 0,
                "resets_at": next_day.isoformat()
            }
        )

    return {
        "limit": DAILY_UPLOAD_LIMIT,
        "used": used,
        "remaining": DAILY_UPLOAD_LIMIT - used,
        "resets_at": next_day.isoformat()
    }
