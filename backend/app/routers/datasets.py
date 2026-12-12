import json
import zipfile

from uuid import uuid4
from io import BytesIO

import pandas as pd

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.config import MAX_UPLOAD_MB
from app.dependencies import get_current_session

from app.services.storage_service import (
    create_dataset_storage,
    get_dataset_path,
    get_session_path
)


router = APIRouter()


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

        dataset_id = str(uuid4())

        dataset_path = create_dataset_storage(
            session_id,
            dataset_id
        )

        with open(
            dataset_path / "uploaded.xlsx",
            "wb"
        ) as output_file:
            output_file.write(file_content)

        info = {
            "dataset_id": dataset_id,
            "filename": filename,
            "sheets": sheet_names,
            "status": "awaiting_sheet_selection"
        }

        with open(
            dataset_path / "info.json",
            "w",
            encoding="utf-8"
        ) as output_file:
            json.dump(info, output_file, indent=4)

        return {
            "dataset_id": dataset_id,
            "filename": filename,
            "sheets": sheet_names
        }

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

    dataset_id = str(uuid4())

    dataset_path = create_dataset_storage(
        session_id,
        dataset_id
    )

    original_path = dataset_path / "original.csv"

    with open(original_path, "wb") as output_file:
        output_file.write(file_content)

    info = {
        "dataset_id": dataset_id,
        "filename": filename,
        "rows": len(dataframe),
        "columns": len(dataframe.columns)
    }

    with open(
        dataset_path / "info.json",
        "w",
        encoding="utf-8"
    ) as output_file:
        json.dump(info, output_file, indent=4)

    return {
        "dataset_id": dataset_id,
        "filename": filename
    }

@router.post("/datasets/{dataset_id}/select-sheet")
async def select_excel_sheet(
    dataset_id: str,
    sheet_name: str,
    session_id: str = Depends(get_current_session)
):
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    info_path = dataset_path / "info.json"
    excel_path = dataset_path / "uploaded.xlsx"

    if not info_path.exists() or not excel_path.exists():
        raise HTTPException(
            status_code=400,
            detail="Excel sheet selection is not available"
        )

    with open(info_path, "r", encoding="utf-8") as file:
        info = json.load(file)

    if sheet_name not in info.get("sheets", []):
        raise HTTPException(
            status_code=400,
            detail="Invalid sheet name"
        )

    try:
        dataframe = pd.read_excel(
            excel_path,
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

    original_path = dataset_path / "original.csv"

    dataframe.to_csv(original_path, index=False)

    info["selected_sheet"] = sheet_name
    info["rows"] = len(dataframe)
    info["columns"] = len(dataframe.columns)
    info["status"] = "ready"

    with open(info_path, "w", encoding="utf-8") as file:
        json.dump(info, file, indent=4)

    excel_path.unlink()

    return {
        "dataset_id": dataset_id,
        "selected_sheet": sheet_name,
        "rows": len(dataframe),
        "columns": len(dataframe.columns)
    }


@router.get("/datasets")
def list_my_datasets(
    session_id: str = Depends(get_current_session)
):
    session_path = get_session_path(session_id)

    if session_path is None:
        raise HTTPException(status_code=404, detail="Session not found")

    datasets = []

    for dataset_path in session_path.iterdir():
        if not dataset_path.is_dir():
            continue

        info_path = dataset_path / "info.json"

        if not info_path.is_file():
            continue

        try:
            with open(info_path, "r", encoding="utf-8") as file:
                info = json.load(file)

            datasets.append({
                "dataset_id": dataset_path.name,
                "filename": info.get("filename", "Untitled dataset"),
                "rows": info.get("rows"),
                "columns": info.get("columns"),
                "status": info.get("status", "ready"),
                "selected_sheet": info.get("selected_sheet")
            })

        except (OSError, ValueError):
            continue

    return {"datasets": datasets}
