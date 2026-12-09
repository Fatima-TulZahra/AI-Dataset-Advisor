
from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import FileResponse

import pandas as pd

from app.dependencies import get_current_session
from app.services.storage_service import get_dataset_path
from app.services.cleaner import (
    generate_cleaning_suggestions,
    build_auto_cleaning_plan,
    execute_cleaning_plan,
)

router = APIRouter()


def read_original_dataset(dataset_path):
    original_file = dataset_path / "original.csv"

    if not original_file.is_file():
        raise HTTPException(404, detail="Original dataset not found")

    try:
        return pd.read_csv(original_file)
    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
    ):
        raise HTTPException(400, detail="Unable to read dataset")


def suggestion_key(item):
    return (
        item.get("type"),
        item.get("column"),
        item.get("recommended_action"),
    )


@router.get("/datasets/{dataset_id}/cleaning/suggestions")
def get_cleaning_suggestions(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        raise HTTPException(404, detail="Dataset not found")

    dataframe = read_original_dataset(dataset_path)
    suggestions = generate_cleaning_suggestions(dataframe)

    return {
        "dataset_id": dataset_id,
        "total_suggestions": len(suggestions),
        "suggestions": suggestions,
    }


@router.post("/datasets/{dataset_id}/cleaning/apply")
def apply_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session),
):
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        raise HTTPException(404, detail="Dataset not found")

    if not selected_suggestions:
        raise HTTPException(400, detail="Select at least one recommendation")

    dataframe = read_original_dataset(dataset_path)

    current_suggestions = generate_cleaning_suggestions(dataframe)
    suggestions_by_key = {
        suggestion_key(item): item
        for item in current_suggestions
    }

    verified_suggestions = []

    for selected in selected_suggestions:
        if not isinstance(selected, dict):
            raise HTTPException(400, detail="Invalid recommendation")

        key = suggestion_key(selected)
        actual_suggestion = suggestions_by_key.get(key)

        if actual_suggestion is None:
            raise HTTPException(
                400,
                detail="A selected recommendation is no longer valid",
            )

        verified_suggestions.append(actual_suggestion)

    plan, needs_confirmation = build_auto_cleaning_plan(
        verified_suggestions
    )

    has_operations = any([
        bool(plan["conversions"]),
        bool(plan["normalize_text_columns"]),
        plan["drop_duplicates"],
        bool(plan["drop_columns"]),
        bool(plan["impute_columns"]),
    ])

    if not has_operations:
        return {
            "status": "manual_review_required",
            "applied": False,
            "message": "Selected recommendations require manual review. No changes were applied.",
            "needs_confirmation": needs_confirmation,
        }

    try:
        cleaned_dataframe, report = execute_cleaning_plan(
            dataframe,
            plan,
        )
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(400, detail=str(exc))

    cleaned_file = dataset_path / "cleaned.csv"

    try:
        cleaned_dataframe.to_csv(cleaned_file, index=False)
    except OSError:
        raise HTTPException(500, detail="Unable to save cleaned dataset")

    return {
        "status": (
            "applied_with_manual_review"
            if needs_confirmation
            else "applied"
        ),
        "applied": True,
        "rows_before": len(dataframe),
        "rows_after": len(cleaned_dataframe),
        "columns_before": len(dataframe.columns),
        "columns_after": len(cleaned_dataframe.columns),
        "report": report,
        "needs_confirmation": needs_confirmation,
        "download_available": True,
    }


@router.get("/datasets/{dataset_id}/cleaning/download")
def download_cleaned_dataset(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        raise HTTPException(404, detail="Dataset not found")

    cleaned_file = dataset_path / "cleaned.csv"

    if not cleaned_file.is_file():
        raise HTTPException(404, detail="No cleaned dataset available")

    return FileResponse(
        path=cleaned_file,
        media_type="text/csv",
        filename="cleaned_dataset.csv",
    )
