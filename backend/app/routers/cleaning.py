
import json

import pandas as pd

from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import FileResponse

from app.dependencies import get_current_session
from app.services.storage_service import get_dataset_path

from app.services.cleaner import (
    generate_cleaning_suggestions,
    build_auto_cleaning_plan,
    execute_cleaning_plan,
)


router = APIRouter()


# --------------------------------------------------
# READ ORIGINAL DATASET
# --------------------------------------------------

def read_original_dataset(dataset_path):
    original_file = dataset_path / "original.csv"

    if not original_file.is_file():
        raise HTTPException(
            404,
            detail="Original dataset not found"
        )

    try:
        return pd.read_csv(original_file)

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
    ):
        raise HTTPException(
            400,
            detail="Unable to read dataset"
        )


# --------------------------------------------------
# SUGGESTION IDENTIFICATION
# --------------------------------------------------

def suggestion_key(item):
    return (
        item.get("type"),
        item.get("column"),
        item.get("recommended_action"),
    )


def verify_selected_suggestions(dataframe, selected_suggestions):

    if not selected_suggestions:
        raise HTTPException(
            400,
            detail="Select at least one recommendation"
        )

    current_suggestions = generate_cleaning_suggestions(dataframe)

    suggestions_by_key = {
        suggestion_key(item): item
        for item in current_suggestions
    }

    verified_suggestions = []

    for selected in selected_suggestions:

        if not isinstance(selected, dict):
            raise HTTPException(
                400,
                detail="Invalid recommendation"
            )

        actual_suggestion = suggestions_by_key.get(
            suggestion_key(selected)
        )

        if actual_suggestion is None:
            raise HTTPException(
                400,
                detail="A selected recommendation is no longer valid"
            )

        verified_suggestions.append(actual_suggestion)

    return verified_suggestions


# --------------------------------------------------
# PREVIEW SNAPSHOT
# --------------------------------------------------

def make_preview_snapshot(dataframe):

    preview = dataframe.head(12)

    return {
        "rows": int(len(dataframe)),

        "columns_count": int(len(dataframe.columns)),

        "columns": [
            str(column)
            for column in dataframe.columns
        ],

        "preview_row_ids": json.loads(
            pd.Series(preview.index).to_json(
                orient="values"
            )
        ),

        "preview_rows": json.loads(
            preview.to_json(
                orient="records",
                date_format="iso"
            )
        ),
    }


# --------------------------------------------------
# COMPARE BEFORE AND AFTER DATASETS
# --------------------------------------------------

def compare_snapshots(before, after):

    common_columns = [
        column
        for column in before.columns
        if column in after.columns
    ]

    shared_indices = before.index.intersection(
        after.index
    )

    changed_cells = []
    total_changed_cells = 0

    for column in common_columns:

        old_values = before.loc[
            shared_indices, column
        ].astype("string")

        new_values = after.loc[
            shared_indices, column
        ].astype("string")

        changed = (
            old_values.fillna("<NULL>") !=
            new_values.fillna("<NULL>")
        )

        changed_indices = changed[changed].index

        total_changed_cells += len(changed_indices)

        for row_id in changed_indices[:100]:

            old_value = before.at[row_id, column]
            new_value = after.at[row_id, column]

            changed_cells.append({
                "row_id": str(row_id),

                "column": str(column),

                "old_value": json.loads(
                    pd.Series([old_value]).to_json(
                        orient="values"
                    )
                )[0],

                "new_value": json.loads(
                    pd.Series([new_value]).to_json(
                        orient="values"
                    )
                )[0],
            })

    removed_columns = [
        str(column)
        for column in before.columns
        if column not in after.columns
    ]

    removed_row_ids = [
        str(row_id)
        for row_id in before.index.difference(
            after.index
        )[:100]
    ]

    return {
        "rows_removed": int(
            len(before) - len(after)
        ),

        "removed_row_ids": removed_row_ids,

        "columns_removed": removed_columns,

        "changed_cells": changed_cells,

        "total_changed_cells": total_changed_cells,
    }


# --------------------------------------------------
# EXECUTE ONE CLEANING OPERATION
# --------------------------------------------------

def execute_one_suggestion(dataframe, suggestion):

    plan, needs_confirmation = build_auto_cleaning_plan(
        [suggestion]
    )

    has_operations = any([
        bool(plan["conversions"]),
        bool(plan["normalize_text_columns"]),
        plan["drop_duplicates"],
        bool(plan["drop_columns"]),
        bool(plan["impute_columns"]),
    ])

    if not has_operations:
        return (
            dataframe.copy(),
            {},
            needs_confirmation,
            False,
        )

    try:
        cleaned_dataframe, report = execute_cleaning_plan(
            dataframe,
            plan,
        )

    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(
            400,
            detail=str(exc)
        )

    return (
        cleaned_dataframe,
        report,
        needs_confirmation,
        True,
    )


# --------------------------------------------------
# GET CLEANING SUGGESTIONS
# --------------------------------------------------

@router.get("/datasets/{dataset_id}/cleaning/suggestions")
def get_cleaning_suggestions(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            404,
            detail="Dataset not found"
        )

    dataframe = read_original_dataset(dataset_path)

    suggestions = generate_cleaning_suggestions(
        dataframe
    )

    return {
        "dataset_id": dataset_id,

        "total_suggestions": len(suggestions),

        "suggestions": suggestions,
    }


# --------------------------------------------------
# LIVE CLEANING PREVIEW
# --------------------------------------------------

@router.post("/datasets/{dataset_id}/cleaning/preview")
def preview_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session),
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            404,
            detail="Dataset not found"
        )

    original_df = read_original_dataset(
        dataset_path
    )

    verified_suggestions = verify_selected_suggestions(
        original_df,
        selected_suggestions
    )

    current_df = original_df.copy()

    steps = []

    for index, suggestion in enumerate(
        verified_suggestions,
        start=1
    ):

        before_df = current_df.copy()

        (
            current_df,
            report,
            needs_confirmation,
            applied,
        ) = execute_one_suggestion(
            current_df,
            suggestion
        )

        changes = compare_snapshots(
            before_df,
            current_df
        )

        steps.append({

            "step": index,

            "suggestion": suggestion,

            "applied": applied,

            "before": make_preview_snapshot(
                before_df
            ),

            "after": make_preview_snapshot(
                current_df
            ),

            "changes": changes,

            "report": report,

            "needs_confirmation": needs_confirmation,

        })

    return {

        "dataset_id": dataset_id,

        "initial": make_preview_snapshot(
            original_df
        ),

        "steps": steps,

        "final": make_preview_snapshot(
            current_df
        ),

    }


# --------------------------------------------------
# APPLY CLEANING
# --------------------------------------------------

@router.post("/datasets/{dataset_id}/cleaning/apply")
def apply_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session),
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            404,
            detail="Dataset not found"
        )

    original_df = read_original_dataset(
        dataset_path
    )

    verified_suggestions = verify_selected_suggestions(
        original_df,
        selected_suggestions
    )

    current_df = original_df.copy()

    reports = []
    all_needs_confirmation = []
    any_operation_applied = False

    for suggestion in verified_suggestions:

        (
            current_df,
            report,
            needs_confirmation,
            applied,
        ) = execute_one_suggestion(
            current_df,
            suggestion
        )

        any_operation_applied = (
            any_operation_applied or applied
        )

        reports.append({
            "suggestion": suggestion,
            "report": report,
            "applied": applied,
        })

        all_needs_confirmation.extend(
            needs_confirmation
        )

    if not any_operation_applied:

        return {
            "status": "manual_review_required",

            "applied": False,

            "message": (
                "Selected recommendations require manual review. "
                "No changes were applied."
            ),

            "needs_confirmation": all_needs_confirmation,
        }

    cleaned_file = dataset_path / "cleaned.csv"

    try:
        current_df.to_csv(
            cleaned_file,
            index=False
        )

    except OSError:
        raise HTTPException(
            500,
            detail="Unable to save cleaned dataset"
        )

    return {

        "status": (
            "applied_with_manual_review"
            if all_needs_confirmation
            else "applied"
        ),

        "applied": True,

        "rows_before": len(original_df),

        "rows_after": len(current_df),

        "columns_before": len(original_df.columns),

        "columns_after": len(current_df.columns),

        "report": {
            "steps": reports
        },

        "needs_confirmation": all_needs_confirmation,

        "download_available": True,

    }


# --------------------------------------------------
# DOWNLOAD CLEANED DATASET
# --------------------------------------------------

@router.get("/datasets/{dataset_id}/cleaning/download")
def download_cleaned_dataset(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):

    dataset_path = get_dataset_path(
        session_id,
        dataset_id
    )

    if dataset_path is None:
        raise HTTPException(
            404,
            detail="Dataset not found"
        )

    cleaned_file = dataset_path / "cleaned.csv"

    if not cleaned_file.is_file():
        raise HTTPException(
            404,
            detail="No cleaned dataset available"
        )

    return FileResponse(
        path=cleaned_file,

        media_type="text/csv",

        filename="cleaned_dataset.csv",
    )
