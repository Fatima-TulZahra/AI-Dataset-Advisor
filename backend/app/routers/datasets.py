"""Dataset upload and management routes."""

import json
import zipfile
from datetime import datetime, timedelta, timezone

from uuid import uuid4
from io import BytesIO

import pandas as pd

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import func, select, delete

from app.config import MAX_UPLOAD_MB
from app.database import SessionLocal
from app.dependencies import get_current_session
from app.models import Dataset, Session
from app.models.cleaning_history import CleaningHistory
from app.services.upload_quota import enforce_daily_upload_limit

from app.services import supabase_storage_service


router = APIRouter()


def get_dataset_storage_path(session_id, dataset_id):
    """Generate an isolated Supabase Storage folder path."""

    return f"{session_id}/{dataset_id}"


def save_dataset_metadata(
    dataset_id,
    session_id,
    filename,
    file_type,
    storage_path,
    status,
    rows=None,
    columns=None
):
    """Save dataset metadata in PostgreSQL."""

    db = SessionLocal()

    try:
        session = db.get(Session, session_id)

        if session is None:
            raise HTTPException(
                status_code=404,
                detail="Session not found"
            )

        quota = None
        if status == "ready":
            quota = enforce_daily_upload_limit(db, session.user_id)

        dataset = Dataset(
            id=dataset_id,
            user_id=session.user_id,
            session_id=session_id,
            filename=filename,
            file_type=file_type,
            rows=rows,
            columns=columns,
            status=status,
            storage_path=storage_path
        )

        db.add(dataset)
        db.commit()

        if quota is not None:
            return {
                "limit": quota["limit"],
                "used": quota["used"] + 1,
                "remaining": quota["remaining"] - 1,
                "resets_at": quota["resets_at"]
            }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


@router.post("/datasets/upload")
async def upload_csv(
    file: UploadFile = File(...),
    session_id: str = Depends(get_current_session)
):
    filename = file.filename or ""

    file_extension = filename.lower().split(".")[-1]

    if file_extension not in ["csv", "xlsx"]:
        raise HTTPException(
            status_code=400,
            detail="Only CSV and XLSX files are supported"
        )

    allowed_types = [
        "text/csv",
        "application/vnd.ms-excel",
        "application/octet-stream",
        "text/plain",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ]

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Invalid file content type"
        )

    max_size = MAX_UPLOAD_MB * 1024 * 1024
    file_content = await file.read(max_size + 1)

    if len(file_content) > max_size:
        raise HTTPException(
            status_code=413,
            detail="File size exceeds 20 MB limit"
        )

    dataset_id = str(uuid4())

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    uploaded_objects = []

    # Excel file processing
    if file_extension == "xlsx":

        try:
            file_buffer = BytesIO(file_content)

            if not zipfile.is_zipfile(file_buffer):
                raise ValueError("Invalid Excel file")

            excel_file = pd.ExcelFile(
                BytesIO(file_content),
                engine="openpyxl"
            )

            sheet_names = excel_file.sheet_names
            excel_file.close()

            if not sheet_names:
                raise ValueError("Excel file contains no sheets")

        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Invalid or corrupted Excel file"
            )

        try:
            excel_storage_path = f"{storage_path}/uploaded.xlsx"

            supabase_storage_service.upload_file(
                excel_storage_path,
                file_content,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            )

            uploaded_objects.append(excel_storage_path)

            info = {
                "dataset_id": dataset_id,
                "filename": filename,
                "sheets": sheet_names,
                "status": "awaiting_sheet_selection"
            }

            info_storage_path = f"{storage_path}/info.json"

            supabase_storage_service.upload_file(
                info_storage_path,
                json.dumps(info, indent=4).encode("utf-8"),
                "application/json"
            )

            uploaded_objects.append(info_storage_path)

            save_dataset_metadata(
                dataset_id=dataset_id,
                session_id=session_id,
                filename=filename,
                file_type="xlsx",
                storage_path=storage_path,
                status="awaiting_sheet_selection"
            )

        except Exception:
            for object_path in uploaded_objects:
                try:
                    supabase_storage_service.delete_file(object_path)
                except Exception:
                    pass

            raise

        return {
            "dataset_id": dataset_id,
            "filename": filename,
            "sheets": sheet_names
        }

    # CSV file processing
    try:
        dataframe = pd.read_csv(BytesIO(file_content))

    except (pd.errors.ParserError, UnicodeDecodeError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted CSV file"
        )

    if dataframe.empty or len(dataframe) < 10:
        raise HTTPException(
            status_code=400,
            detail="CSV must contain at least 10 rows"
        )

    try:
        original_storage_path = f"{storage_path}/original.csv"

        supabase_storage_service.upload_file(
            original_storage_path,
            file_content,
            "text/csv"
        )

        uploaded_objects.append(original_storage_path)

        info = {
            "dataset_id": dataset_id,
            "filename": filename,
            "rows": len(dataframe),
            "columns": len(dataframe.columns),
            "status": "ready"
        }

        info_storage_path = f"{storage_path}/info.json"

        supabase_storage_service.upload_file(
            info_storage_path,
            json.dumps(info, indent=4).encode("utf-8"),
            "application/json"
        )

        uploaded_objects.append(info_storage_path)

        usage = save_dataset_metadata(
            dataset_id=dataset_id,
            session_id=session_id,
            filename=filename,
            file_type="csv",
            storage_path=storage_path,
            status="ready",
            rows=len(dataframe),
            columns=len(dataframe.columns)
        )

    except Exception:
        for object_path in uploaded_objects:
            try:
                supabase_storage_service.delete_file(object_path)
            except Exception:
                pass

        raise

    return {
        "dataset_id": dataset_id,
        "filename": filename,
        "usage": usage
    }


@router.post("/datasets/{dataset_id}/select-sheet")
async def select_excel_sheet(
    dataset_id: str,
    sheet_name: str,
    session_id: str = Depends(get_current_session)
):
    db = SessionLocal()

    try:
        session = db.get(Session, session_id)

        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="User authentication required"
            )

        dataset = db.scalar(
            select(Dataset).where(
                Dataset.id == dataset_id,
                Dataset.user_id == session.user_id
            )
        )

        if dataset is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        storage_path = dataset.storage_path

        info_storage_path = f"{storage_path}/info.json"
        excel_storage_path = f"{storage_path}/uploaded.xlsx"

        try:
            info_content = supabase_storage_service.download_file(
                info_storage_path
            )

            excel_content = supabase_storage_service.download_file(
                excel_storage_path
            )

            info = json.loads(info_content.decode("utf-8"))

        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Excel sheet selection is not available"
            )

        if sheet_name not in info.get("sheets", []):
            raise HTTPException(
                status_code=400,
                detail="Invalid sheet name"
            )

        try:
            dataframe = pd.read_excel(
                BytesIO(excel_content),
                sheet_name=sheet_name,
                engine="openpyxl"
            )

        except (ValueError, OSError, ImportError):
            raise HTTPException(
                status_code=400,
                detail="Unable to read selected Excel sheet"
            )

        if dataframe.empty or len(dataframe) < 10:
            raise HTTPException(
                status_code=400,
                detail="Selected sheet must contain at least 10 rows"
            )

        csv_content = dataframe.to_csv(
            index=False
        ).encode("utf-8")

        quota = enforce_daily_upload_limit(db, dataset.user_id)

        original_storage_path = f"{storage_path}/original.csv"

        try:
            supabase_storage_service.upload_file(
                original_storage_path,
                csv_content,
                "text/csv"
            )

            dataset.selected_sheet = sheet_name
            dataset.rows = len(dataframe)
            dataset.columns = len(dataframe.columns)
            dataset.status = "ready"
            dataset.created_at = datetime.now(timezone.utc)

            db.commit()

        except Exception:
            db.rollback()

            try:
                supabase_storage_service.delete_file(
                    original_storage_path
                )
            except Exception:
                pass

            raise

        supabase_storage_service.delete_file(
            excel_storage_path
        )

        return {
            "dataset_id": dataset_id,
            "selected_sheet": sheet_name,
            "rows": len(dataframe),
            "columns": len(dataframe.columns),
            "usage": {
                "limit": quota["limit"],
                "used": quota["used"] + 1,
                "remaining": quota["remaining"] - 1,
                "resets_at": quota["resets_at"]
            }
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


@router.get("/datasets")
def list_my_datasets(
    session_id: str = Depends(get_current_session)
):
    db = SessionLocal()

    try:
        # Get the logged-in user's ID from the current session.
        session = db.get(Session, session_id)

        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="User authentication required"
            )

        user_id = session.user_id

        # Fetch all datasets belonging to this user.
        datasets = db.scalars(
            select(Dataset)
            .where(Dataset.user_id == user_id)
            .order_by(Dataset.created_at.desc())
        ).all()

        return {
            "datasets": [
                {
                    "dataset_id": dataset.id,
                    "filename": dataset.filename,
                    "rows": dataset.rows,
                    "columns": dataset.columns,
                    "status": dataset.status,
                    "selected_sheet": dataset.selected_sheet
                }
                for dataset in datasets
            ]
        }

    finally:
        db.close()


@router.get("/datasets/usage")
def get_upload_usage(
    session_id: str = Depends(get_current_session)
):
    """Return the authenticated user's daily upload usage."""
    db = SessionLocal()

    try:
        session = db.get(Session, session_id)
        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Please log in to view upload usage."
            )

        now = datetime.now(timezone.utc)
        day_start = now.replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        next_day = day_start + timedelta(days=1)

        used = db.scalar(
            select(func.count(Dataset.id)).where(
                Dataset.user_id == session.user_id,
                Dataset.status == "ready",
                Dataset.created_at >= day_start,
                Dataset.created_at < next_day
            )
        ) or 0

        limit = 3
        return {
            "limit": limit,
            "used": used,
            "remaining": max(0, limit - used),
            "resets_at": next_day.isoformat()
        }
    finally:
        db.close()

@router.delete("/datasets/{dataset_id}")
def delete_my_dataset(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    db = SessionLocal()

    try:
        # Verify logged-in session.
        session = db.get(Session, session_id)

        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="User authentication required"
            )

        # Verify dataset ownership.
        dataset = db.scalar(
            select(Dataset).where(
                Dataset.id == dataset_id,
                Dataset.user_id == session.user_id
            )
        )

        if dataset is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        # Save storage path before deleting database record.
        storage_path = dataset.storage_path

        # Delete all files from Supabase Storage.
        try:
            deleted_files = supabase_storage_service.delete_folder(
                storage_path
            )

        except Exception:
            raise HTTPException(
                status_code=500,
                detail="Unable to delete dataset files from storage"
            )

        # Delete related cleaning history.
        db.execute(
            delete(CleaningHistory).where(
                CleaningHistory.dataset_id == dataset_id
            )
        )

        # Delete dataset record.
        db.delete(dataset)

        db.commit()

        return {
            "message": "Dataset deleted successfully",
            "dataset_id": dataset_id,
            "deleted_files": deleted_files
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to delete dataset"
        )

    finally:
        db.close()