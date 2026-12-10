import json
import pandas as pd

from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from app.dependencies import get_current_session
from app.services.storage_service import get_dataset_path

from app.services.cleaner import (
    generate_cleaning_suggestions,
    build_auto_cleaning_plan,
    execute_cleaning_with_snapshots,
    execute_review_actions,
    execute_cleaning_plan
)

router = APIRouter()


class ReviewActionsRequest(BaseModel):
    approved_action_ids: list[str] = Field(default_factory=list)


# =========================================================
# COMMON HELPER FUNCTIONS FOR GUIDED CLEANING
# =========================================================

def read_original_dataset(dataset_path):

    original_file = dataset_path / "original.csv"

    if not original_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original dataset not found"
        )

    try:
        return pd.read_csv(original_file)

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError
    ):
        raise HTTPException(
            status_code=400,
            detail="Unable to read dataset"
        )


def suggestion_key(item):

    return (
        item.get("type"),
        item.get("column"),
        item.get("recommended_action")
    )


def verify_selected_suggestions(dataframe, selected_suggestions):

    current_suggestions = generate_cleaning_suggestions(
        dataframe
    )

    available_suggestions = {
        suggestion_key(item): item
        for item in current_suggestions
    }

    verified_suggestions = []

    for selected in selected_suggestions:

        key = suggestion_key(selected)

        if key not in available_suggestions:
            continue

        verified_suggestions.append(
            available_suggestions[key]
        )

    return verified_suggestions


def make_preview_snapshot(dataframe):

    return {
        "rows": len(dataframe),
        "columns_count": len(dataframe.columns),
        "columns": dataframe.columns.tolist(),
        "preview_row_ids": dataframe.index.tolist()[:7],
        "preview_rows": json.loads(
            dataframe.head(7).to_json(
                orient="records",
                date_format="iso"
            )
        )
    }


def compare_snapshots(before, after):

    before_rows = before["preview_rows"]
    after_rows = after["preview_rows"]

    before_columns = before["columns"]
    after_columns = after["columns"]

    return {
        "rows_removed": max(
            0,
            before["rows"] - after["rows"]
        ),
        "removed_row_ids": [],
        "columns_removed": [
            column
            for column in before_columns
            if column not in after_columns
        ],
        "changed_cells": [],
        "total_changed_cells": 0
    }


def execute_one_suggestion(dataframe, suggestion):

    plan, needs_confirmation = build_auto_cleaning_plan(
        [suggestion]
    )

    has_operations = any([
        plan.get("conversions"),
        plan.get("normalize_text_columns"),
        plan.get("drop_duplicates"),
        plan.get("drop_columns"),
        plan.get("impute_columns")
    ])

    if not has_operations:

        return dataframe, {
            "status": "manual_review_required",
            "needs_confirmation": needs_confirmation
        }

    cleaned_dataframe, report = execute_cleaning_plan(
        dataframe,
        plan
    )

    return cleaned_dataframe, {
        "status": "success",
        "report": report,
        "needs_confirmation": needs_confirmation
    }


# =========================================================
# GET CLEANING SUGGESTIONS
# =========================================================

@router.get("/datasets/{dataset_id}/cleaning/suggestions")
def get_cleaning_suggestions(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    dataframe = read_original_dataset(dataset_path)

    suggestions = generate_cleaning_suggestions(
        dataframe
    )

    return {
        "dataset_id": dataset_id,
        "total_suggestions": len(suggestions),
        "suggestions": suggestions
    }


# =========================================================
# AUTO CLEANING
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/auto")
def execute_auto_cleaning(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    original_file = dataset_path / "original.csv"

    if not original_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original dataset not found"
        )

    try:

        # 1. Read original dataset
        dataframe = pd.read_csv(original_file)

        # 2. Detect cleaning issues
        suggestions = generate_cleaning_suggestions(
            dataframe
        )

        # 3. Build safe cleaning plan
        plan, needs_confirmation = build_auto_cleaning_plan(
            suggestions
        )

        # 4. Execute automatic operations
        cleaned_dataframe, report, steps = (
            execute_cleaning_with_snapshots(
                dataframe,
                plan
            )
        )

        # 5. Save automatic result separately
        auto_cleaned_file = dataset_path / "auto_cleaned.csv"
        temporary_file = dataset_path / "auto_cleaned.tmp.csv"

        cleaned_dataframe.to_csv(
            temporary_file,
            index=False
        )

        temporary_file.replace(auto_cleaned_file)

        # Also save current result as cleaned.csv
        cleaned_file = dataset_path / "cleaned.csv"
        cleaned_temporary_file = dataset_path / "cleaned.tmp.csv"

        cleaned_dataframe.to_csv(
            cleaned_temporary_file,
            index=False
        )

        cleaned_temporary_file.replace(cleaned_file)

        # 6. Initial dataset snapshot
        initial_snapshot = {
            "rows": len(dataframe),
            "columns": len(dataframe.columns),
            "missing_cells": int(
                dataframe.isna().sum().sum()
            ),
            "preview": json.loads(
                dataframe.head(7).to_json(
                    orient="records",
                    date_format="iso"
                )
            )
        }

        # 7. Return playback data
        return {
            "dataset_id": dataset_id,
            "status": "success",
            "message": "Automatic cleaning completed successfully.",
            "cleaned_file": "cleaned.csv",
            "total_suggestions": len(suggestions),
            "automatic_actions": len(steps),
            "needs_confirmation": needs_confirmation,
            "initial_snapshot": initial_snapshot,
            "steps": steps,
            "rows_before": len(dataframe),
            "rows_after": len(cleaned_dataframe),
            "columns_before": len(dataframe.columns),
            "columns_after": len(cleaned_dataframe.columns),
            "report": report
        }

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
        ValueError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail=f"Automatic cleaning failed: {str(error)}"
        )


# =========================================================
# AUTO CLEAN REVIEW ACTIONS
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/review")
def execute_review_cleaning(
    dataset_id: str,
    request: ReviewActionsRequest,
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    original_file = dataset_path / "original.csv"
    auto_cleaned_file = dataset_path / "auto_cleaned.csv"

    if not original_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original dataset not found"
        )

    if not auto_cleaned_file.is_file():
        raise HTTPException(
            status_code=400,
            detail="Run automatic cleaning before reviewing actions."
        )

    try:

        # 1. Read original data to regenerate suggestions
        original_dataframe = pd.read_csv(original_file)

        suggestions = generate_cleaning_suggestions(
            original_dataframe
        )

        # 2. Read automatic cleaning result
        dataframe = pd.read_csv(auto_cleaned_file)

        # 3. Execute only approved review actions
        cleaned_dataframe, review_report = execute_review_actions(
            dataframe,
            suggestions,
            request.approved_action_ids
        )

        # 4. Identify rejected actions
        review_suggestions = [
            suggestion
            for suggestion in suggestions
            if suggestion.get("safe_for_auto") is False
        ]

        rejected_actions = [
            suggestion["id"]
            for suggestion in review_suggestions
            if suggestion["id"] not in request.approved_action_ids
        ]

        # 5. Save final cleaned dataset
        cleaned_file = dataset_path / "cleaned.csv"
        temporary_file = dataset_path / "cleaned.tmp.csv"

        cleaned_dataframe.to_csv(
            temporary_file,
            index=False
        )

        temporary_file.replace(cleaned_file)

        # 6. Return final result
        return {
            "dataset_id": dataset_id,
            "status": "success",
            "message": "Review actions processed successfully.",
            "approved_actions": review_report,
            "rejected_actions": rejected_actions,
            "rows_before": len(dataframe),
            "rows_after": len(cleaned_dataframe),
            "columns_before": len(dataframe.columns),
            "columns_after": len(cleaned_dataframe.columns),
            "missing_cells": int(
                cleaned_dataframe.isna().sum().sum()
            ),
            "preview": json.loads(
                cleaned_dataframe.head(7).to_json(
                    orient="records",
                    date_format="iso"
                )
            ),
            "cleaned_file": "cleaned.csv"
        }

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
        ValueError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail=f"Review cleaning failed: {str(error)}"
        )


# =========================================================
# GUIDED CLEANING - PREVIEW
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/preview")
def preview_guided_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    try:

        dataframe = read_original_dataset(
            dataset_path
        )

        verified_suggestions = verify_selected_suggestions(
            dataframe,
            selected_suggestions
        )

        initial_snapshot = make_preview_snapshot(
            dataframe
        )

        current_dataframe = dataframe.copy()
        steps = []

        for index, suggestion in enumerate(
            verified_suggestions
        ):

            before_snapshot = make_preview_snapshot(
                current_dataframe
            )

            updated_dataframe, result = execute_one_suggestion(
                current_dataframe,
                suggestion
            )

            after_snapshot = make_preview_snapshot(
                updated_dataframe
            )

            changes = compare_snapshots(
                before_snapshot,
                after_snapshot
            )

            steps.append({
                "step": index + 1,
                "suggestion": suggestion,
                "before": before_snapshot,
                "after": after_snapshot,
                "changes": changes,
                "result": result,
                "needs_confirmation": result.get(
                    "needs_confirmation",
                    []
                )
            })

            current_dataframe = updated_dataframe

        return {
            "dataset_id": dataset_id,
            "initial": initial_snapshot,
            "steps": steps,
            "final": make_preview_snapshot(
                current_dataframe
            )
        }

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
        ValueError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail=f"Cleaning preview failed: {str(error)}"
        )


# =========================================================
# GUIDED CLEANING - APPLY
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/apply")
def apply_guided_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    try:

        # Always start from original dataset
        dataframe = read_original_dataset(
            dataset_path
        )

        verified_suggestions = verify_selected_suggestions(
            dataframe,
            selected_suggestions
        )

        cleaned_dataframe = dataframe.copy()

        applied_actions = []
        needs_confirmation = []

        # Apply selected suggestions one by one
        for suggestion in verified_suggestions:

            updated_dataframe, result = execute_one_suggestion(
                cleaned_dataframe,
                suggestion
            )

            if result["status"] == "success":

                cleaned_dataframe = updated_dataframe

                applied_actions.append({
                    "suggestion": suggestion,
                    "report": result.get("report")
                })

            else:

                needs_confirmation.extend(
                    result.get("needs_confirmation", [])
                )

        # No operations could be applied
        if not applied_actions:

            return {
                "dataset_id": dataset_id,
                "status": "manual_review_required",
                "message": "Selected suggestions require manual review.",
                "needs_confirmation": needs_confirmation,
                "applied_actions": [],
                "download_available": False
            }

        # Save final cleaned dataset
        cleaned_file = dataset_path / "cleaned.csv"
        temporary_file = dataset_path / "cleaned.tmp.csv"

        cleaned_dataframe.to_csv(
            temporary_file,
            index=False
        )

        temporary_file.replace(cleaned_file)

        return {
            "dataset_id": dataset_id,
            "status": "success",
            "message": "Guided cleaning applied successfully.",
            "applied_actions": applied_actions,
            "needs_confirmation": needs_confirmation,
            "rows_before": len(dataframe),
            "rows_after": len(cleaned_dataframe),
            "columns_before": len(dataframe.columns),
            "columns_after": len(cleaned_dataframe.columns),
            "missing_cells": int(
                cleaned_dataframe.isna().sum().sum()
            ),
            "preview": json.loads(
                cleaned_dataframe.head(7).to_json(
                    orient="records",
                    date_format="iso"
                )
            ),
            "cleaned_file": "cleaned.csv",
            "download_available": True
        }

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
        ValueError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail=f"Guided cleaning failed: {str(error)}"
        )


# =========================================================
# GUIDED CLEANING - DOWNLOAD
# =========================================================

@router.get("/datasets/{dataset_id}/cleaning/download")
def download_cleaned_dataset(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    cleaned_file = dataset_path / "cleaned.csv"

    if not cleaned_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Cleaned dataset not found. Apply cleaning first."
        )

    return FileResponse(
        path=cleaned_file,
        filename="cleaned.csv",
        media_type="text/csv"
    )
