"""Secure administrator dashboard and management APIs."""
from datetime import datetime, timezone, time
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from app.database import SessionLocal
from app.dependencies import require_admin
from app.models import User, Dataset, Session, AuditLog

router = APIRouter(prefix="/admin", tags=["Admin"])

def utc_day_start():
    now = datetime.now(timezone.utc)
    return datetime.combine(now.date(), time.min, tzinfo=timezone.utc)

@router.get("/dashboard")
def dashboard(admin: dict = Depends(require_admin)):
    db = SessionLocal()
    try:
        today = utc_day_start()
        now = datetime.now(timezone.utc)
        return {
            "total_users": db.query(func.count(User.id)).scalar() or 0,
            "total_datasets": db.query(func.count(Dataset.id)).scalar() or 0,
            "today_uploads": db.query(func.count(Dataset.id)).filter(
                Dataset.created_at >= today,
                Dataset.status == "ready",
                Dataset.user_id.isnot(None)
            ).scalar() or 0,
            "active_sessions": db.query(func.count(Session.id)).filter(
                Session.expires_at > now
            ).scalar() or 0,
            "daily_upload_limit": 3
        }
    finally:
        db.close()

@router.get("/users")
def list_users(page: int = Query(1, ge=1),
               limit: int = Query(20, ge=1, le=100),
               admin: dict = Depends(require_admin)):
    db = SessionLocal()
    try:
        total = db.query(func.count(User.id)).scalar() or 0
        users = db.query(User).order_by(User.created_at.desc()).offset(
            (page - 1) * limit
        ).limit(limit).all()
        counts = db.query(
            Dataset.user_id, func.count(Dataset.id)
        ).filter(Dataset.user_id.isnot(None)).group_by(Dataset.user_id).all()
        dataset_counts = dict(counts)
        return {
            "items": [{
                "id": u.id, "name": u.name, "email": u.email,
                "role": u.role, "created_at": u.created_at.isoformat(),
                "dataset_count": dataset_counts.get(u.id, 0)
            } for u in users],
            "total": total, "page": page, "limit": limit
        }
    finally:
        db.close()

@router.get("/datasets")
def list_datasets(page: int = Query(1, ge=1),
                  limit: int = Query(20, ge=1, le=100),
                  admin: dict = Depends(require_admin)):
    db = SessionLocal()
    try:
        total = db.query(func.count(Dataset.id)).scalar() or 0
        rows = db.query(Dataset, User.name, User.email).outerjoin(
            User, Dataset.user_id == User.id
        ).order_by(Dataset.created_at.desc()).offset(
            (page - 1) * limit
        ).limit(limit).all()
        return {
            "items": [{
                "id": d.id, "filename": d.filename, "file_type": d.file_type,
                "status": d.status, "rows": d.rows, "columns": d.columns,
                "owner_name": name, "owner_email": email,
                "created_at": d.created_at.isoformat()
            } for d, name, email in rows],
            "total": total, "page": page, "limit": limit
        }
    finally:
        db.close()

@router.get("/usage")
def usage_analytics(admin: dict = Depends(require_admin)):
    db = SessionLocal()
    try:
        today = utc_day_start()
        rows = db.query(
            User.id, User.name, User.email,
            func.count(Dataset.id).label("uploads")
        ).outerjoin(
            Dataset,
            (Dataset.user_id == User.id)
            & (Dataset.created_at >= today)
            & (Dataset.status == "ready")
        ).group_by(
            User.id, User.name, User.email
        ).order_by(func.count(Dataset.id).desc(), User.name.asc()).all()
        return {
            "date": today.date().isoformat(),
            "daily_limit": 3,
            "users": [{
                "user_id": uid, "name": name, "email": email,
                "uploads_today": count,
                "remaining": max(0, 3 - count),
                "limit_reached": count >= 3
            } for uid, name, email, count in rows]
        }
    finally:
        db.close()


@router.get("/health")
def system_health(admin: dict = Depends(require_admin)):
    """Return safe operational status without exposing credentials."""
    from sqlalchemy import text
    from app.config import SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET

    db_status = "healthy"
    try:
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
        finally:
            db.close()
    except Exception:
        db_status = "unhealthy"

    storage_status = (
        "configured"
        if SUPABASE_URL and SUPABASE_SECRET_KEY and SUPABASE_BUCKET
        else "not_configured"
    )

    return {
        "status": "healthy" if db_status == "healthy" and storage_status == "configured" else "degraded",
        "database": db_status,
        "storage_configuration": storage_status,
        "api": "healthy"
    }


@router.get("/audit-logs")
def list_audit_logs(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    admin: dict = Depends(require_admin)
):
    """Return paginated, read-only administrator activity records."""
    db = SessionLocal()
    try:
        total = db.query(func.count(AuditLog.id)).scalar() or 0
        logs = db.query(AuditLog).order_by(
            AuditLog.created_at.desc()
        ).offset((page - 1) * limit).limit(limit).all()

        return {
            "items": [{
                "id": item.id,
                "admin_email": item.admin_email,
                "action": item.action,
                "target_type": item.target_type,
                "target_id": item.target_id,
                "request_method": item.request_method,
                "request_path": item.request_path,
                "created_at": item.created_at.isoformat()
            } for item in logs],
            "total": total,
            "page": page,
            "limit": limit
        }
    finally:
        db.close()
