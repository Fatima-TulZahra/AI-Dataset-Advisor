import json
from io import BytesIO, StringIO

import pandas as pd

from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.database import SessionLocal
from app.dependencies import get_current_session
from app.models import Dataset, CleaningHistory

from app.services import supabase_storage_service

from app.services.cleaner import (
    generate_cleaning_suggestions,
    build_auto_cleaning_plan,
    execute_cleaning_with_snapshots,
    execute_review_actions,
    execute_cleaning_plan,
)

router = APIRouter()

router = APIRouter()
def save_cleaning_history(
    dataset_id,
    cleaning_mode,
    actions,
    report,
    rows_before,
    rows_after,
    columns_before,
    columns_after
):
    db = SessionLocal()

    try:
        history = CleaningHistory(
            dataset_id=dataset_id,
            cleaning_mode=cleaning_mode,
            actions=json.loads(
                json.dumps(actions, default=str)
            ),
            report=json.loads(
                json.dumps(report, default=str)
            ),
            rows_before=rows_before,
            rows_after=rows_after,
            columns_before=columns_before,
            columns_after=columns_after
        )

        db.add(history)
        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()

class ReviewActionsRequest(BaseModel):
    approved_action_ids: list[str] = Field(default_factory=list)


# =========================================================
# COMMON STORAGE HELPER FUNCTIONS
# =========================================================

def get_dataset_storage_path(session_id, dataset_id):

    db = SessionLocal()

    try:

        dataset = db.scalar(
            select(Dataset).where(
                Dataset.id == dataset_id,
                Dataset.session_id == session_id
            )
        )

        if dataset is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return dataset.storage_path

    finally:
        db.close()

def get_dataset_original_filename(session_id, dataset_id):

    db = SessionLocal()

    try:

        dataset = db.scalar(
            select(Dataset).where(
                Dataset.id == dataset_id,
                Dataset.session_id == session_id
            )
        )

        if dataset is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return dataset.filename

    finally:
        db.close()


def read_dataset_file(storage_path, filename):

    file_path = f"{storage_path}/{filename}"

    try:

        file_content = supabase_storage_service.download_file(
            file_path
        )

    except Exception as error:

        raise HTTPException(
            status_code=404,
            detail=f"{filename.replace('.csv', '').replace('_', ' ').capitalize()} not found"
        ) from error

    try:

        return pd.read_csv(
            BytesIO(file_content)
        )

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
    ) as error:

        raise HTTPException(
            status_code=400,
            detail="Unable to read dataset"
        ) from error


def upload_dataframe(storage_path, filename, dataframe):

    csv_buffer = StringIO()

    dataframe.to_csv(
        csv_buffer,
        index=False
    )

    file_content = csv_buffer.getvalue().encode("utf-8")

    # Allow overwriting only cleaning output files
    allow_overwrite = filename in (
        "auto_cleaned.csv",
        "cleaned.csv"
    )

    supabase_storage_service.upload_file(
        f"{storage_path}/{filename}",
        file_content,
        "text/csv",
        upsert=allow_overwrite
    )


def read_original_dataset(storage_path):

    return read_dataset_file(
        storage_path,
        "original.csv"
    )


# =========================================================
# GUIDED CLEANING HELPERS
# =========================================================

def suggestion_key(item):

    return (
        item.get("type"),
        item.get("column"),
        item.get("recommended_action"),
    )


def verify_selected_suggestions(dataframe, selected_suggestions):

    if not selected_suggestions:
        raise HTTPException(
            status_code=400,
            detail="Select at least one recommendation"
        )

    current_suggestions = generate_cleaning_suggestions(
        dataframe
    )

    available_suggestions = {
        suggestion_key(item): item
        for item in current_suggestions
    }

    verified_suggestions = []

    for selected in selected_suggestions:

        if not isinstance(selected, dict):
            raise HTTPException(
                status_code=400,
                detail="Invalid recommendation"
            )

        actual_suggestion = available_suggestions.get(
            suggestion_key(selected)
        )

        if actual_suggestion is None:
            raise HTTPException(
                status_code=400,
                detail="A selected recommendation is no longer valid"
            )

        verified_suggestions.append(
            actual_suggestion
        )

    return verified_suggestions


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

    added_columns = [
        str(column)
        for column in after.columns
        if column not in before.columns
    ]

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

        "columns_added": added_columns,

        "columns_removed": removed_columns,

        "changed_cells": changed_cells,

        "total_changed_cells": int(total_changed_cells),
    }


# =========================================================
# EXECUTE ONE GUIDED CLEANING SUGGESTION
# =========================================================

def execute_one_suggestion(dataframe, suggestion):

    if suggestion.get("safe_for_auto") is False:

        try:

            cleaned_dataframe, review_report = (
                execute_review_actions(
                    dataframe,
                    [suggestion],
                    [suggestion["id"]],
                )
            )

        except (ValueError, TypeError, KeyError) as exc:

            raise HTTPException(
                status_code=400,
                detail=str(exc)
            )

        return (
            cleaned_dataframe,
            review_report,
            [],
            True,
        )

    plan, needs_confirmation = build_auto_cleaning_plan(
        [suggestion]
    )

    has_operations = any([
        bool(plan.get("conversions")),
        bool(plan.get("normalize_text_columns")),
        bool(plan.get("drop_duplicates")),
        bool(plan.get("drop_columns")),
        bool(plan.get("impute_columns")),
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
            status_code=400,
            detail=str(exc)
        )

    return (
        cleaned_dataframe,
        report,
        needs_confirmation,
        True,
    )


# =========================================================
# GET CLEANING SUGGESTIONS
# =========================================================

@router.get("/datasets/{dataset_id}/cleaning/suggestions")
def get_cleaning_suggestions(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    dataframe = read_original_dataset(
        storage_path
    )

    suggestions = generate_cleaning_suggestions(
        dataframe
    )

    return {
        "dataset_id": dataset_id,
        "total_suggestions": len(suggestions),
        "suggestions": suggestions,
    }


# =========================================================
# AUTO CLEANING
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/auto")
def execute_auto_cleaning(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    try:

        # 1. Read original dataset
        dataframe = read_original_dataset(
            storage_path
        )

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
        upload_dataframe(
            storage_path,
            "auto_cleaned.csv",
            cleaned_dataframe
        )

        # Also save current result as cleaned.csv
        upload_dataframe(
            storage_path,
            "cleaned.csv",
            cleaned_dataframe
        )

        # Save auto cleaning history
        save_cleaning_history(
            dataset_id=dataset_id,
            cleaning_mode="auto",
            actions=steps,
            report=report,
            rows_before=len(dataframe),
            rows_after=len(cleaned_dataframe),
            columns_before=len(dataframe.columns),
            columns_after=len(cleaned_dataframe.columns)
        )

        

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

    except HTTPException:
        raise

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
        ) from error


# =========================================================
# REVIEW CLEANING
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/review")
def execute_review_cleaning(
    dataset_id: str,
    request: ReviewActionsRequest,
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    try:

        # 1. Read original data to regenerate suggestions
        original_dataframe = read_original_dataset(
            storage_path
        )

        suggestions = generate_cleaning_suggestions(
            original_dataframe
        )

        # 2. Read automatic cleaning result
        try:

            dataframe = read_dataset_file(
                storage_path,
                "auto_cleaned.csv"
            )

        except HTTPException as error:

            if error.status_code == 404:
                raise HTTPException(
                    status_code=400,
                    detail="Run automatic cleaning before reviewing actions."
                ) from error

            raise

        # 3. Get review suggestions only
        review_suggestions = [
            suggestion
            for suggestion in suggestions
            if suggestion.get("safe_for_auto") is False
        ]

        approved_suggestions = [
            suggestion
            for suggestion in review_suggestions
            if suggestion["id"] in request.approved_action_ids
        ]

        rejected_actions = [
            suggestion["id"]
            for suggestion in review_suggestions
            if suggestion["id"] not in request.approved_action_ids
        ]

        # 4. Initial snapshot
        def make_review_snapshot(df):

            return {
                "rows": len(df),

                "columns": len(df.columns),

                "missing_cells": int(
                    df.isna().sum().sum()
                ),

                "preview": json.loads(
                    df.head(7).to_json(
                        orient="records",
                        date_format="iso"
                    )
                ),

                "row_ids": [
                    str(index)
                    for index in df.head(7).index
                ],

                "column_names": [
                    str(column)
                    for column in df.columns
                ],
            }

        initial_snapshot = make_review_snapshot(
            dataframe
        )

        # 5. Execute approved actions one by one
        current_dataframe = dataframe.copy()

        steps = []
        approved_reports = []

        for index, suggestion in enumerate(
            approved_suggestions,
            start=1
        ):

            before_dataframe = current_dataframe.copy()

            updated_dataframe, review_report = (
                execute_review_actions(
                    current_dataframe,
                    [suggestion],
                    [suggestion["id"]]
                )
            )

            changes = compare_snapshots(
                before_dataframe,
                updated_dataframe
            )

            current_dataframe = updated_dataframe

            snapshot = make_review_snapshot(
                current_dataframe
            )

            steps.append({

                "step": index,

                "suggestion": suggestion,

                "applied": True,

                "snapshot": snapshot,

                "preview": snapshot["preview"],

                "after": snapshot,

                "changes": changes,

                "report": review_report,

            })

            approved_reports.append({
                "suggestion": suggestion,
                "report": review_report,
                "applied": True,
            })

        cleaned_dataframe = current_dataframe

        # 6. Save final cleaned dataset to cloud
        upload_dataframe(
            storage_path,
            "cleaned.csv",
            cleaned_dataframe
        )

        # Save review cleaning history
        save_cleaning_history(
            dataset_id=dataset_id,
            cleaning_mode="review",
            actions=(
                [
                    {
                        "status": "approved",
                        **action
                    }
                    for action in approved_reports
                ]
                +
                [
                    {
                        "status": "rejected",
                        "suggestion_id": action_id
                    }
                    for action_id in rejected_actions
                ]
            ),
            report={
                "approved_reports": approved_reports,
                "rejected_actions": rejected_actions
            },
            rows_before=len(dataframe),
            rows_after=len(cleaned_dataframe),
            columns_before=len(dataframe.columns),
            columns_after=len(cleaned_dataframe.columns)
        )

        # 7. Return final result + animation steps
        return {

            "dataset_id": dataset_id,

            "status": "success",

            "message": "Review actions processed successfully.",

            "initial_snapshot": initial_snapshot,

            "steps": steps,

            "approved_actions": approved_reports,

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

    except HTTPException:
        raise

    except (
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        OSError,
        ValueError,
        TypeError,
        KeyError
    ) as error:

        raise HTTPException(
            status_code=400,
            detail=f"Review cleaning failed: {str(error)}"
        ) from error


# =========================================================
# GUIDED CLEANING - PREVIEW
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/preview")
def preview_guided_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    try:

        dataframe = read_original_dataset(
            storage_path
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
            verified_suggestions,
            start=1
        ):

            before_dataframe = current_dataframe.copy()

            updated_dataframe, report, needs_confirmation, applied = (
                execute_one_suggestion(
                    current_dataframe,
                    suggestion
                )
            )

            changes = compare_snapshots(
                before_dataframe,
                updated_dataframe
            )

            steps.append({

                "step": index,

                "suggestion": suggestion,

                "applied": applied,

                "before": make_preview_snapshot(
                    before_dataframe
                ),

                "after": make_preview_snapshot(
                    updated_dataframe
                ),

                "changes": changes,

                "report": report,

                "needs_confirmation": needs_confirmation,

            })

            current_dataframe = updated_dataframe

        return {

            "dataset_id": dataset_id,

            "initial": initial_snapshot,

            "steps": steps,

            "final": make_preview_snapshot(
                current_dataframe
            ),

        }

    except HTTPException:
        raise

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
        ) from error


# =========================================================
# GUIDED CLEANING - APPLY
# =========================================================

@router.post("/datasets/{dataset_id}/cleaning/apply")
def apply_guided_cleaning(
    dataset_id: str,
    selected_suggestions: list[dict] = Body(...),
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    try:

        # Always start from original dataset
        dataframe = read_original_dataset(
            storage_path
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

            updated_dataframe, report, confirmation, applied = (
                execute_one_suggestion(
                    cleaned_dataframe,
                    suggestion
                )
            )

            needs_confirmation.extend(
                confirmation
            )

            if applied:

                cleaned_dataframe = updated_dataframe

                applied_actions.append({

                    "suggestion": suggestion,

                    "report": report,

                    "applied": True,

                })

        # No operations could be applied
        if not applied_actions:

            return {

                "dataset_id": dataset_id,

                "status": "manual_review_required",

                "message": (
                    "Selected suggestions require manual review."
                ),

                "needs_confirmation": needs_confirmation,

                "applied_actions": [],

                "download_available": False,

            }

        # Save final cleaned dataset to cloud
        upload_dataframe(
            storage_path,
            "cleaned.csv",
            cleaned_dataframe
        )

        # Save guided cleaning history
        save_cleaning_history(
            dataset_id=dataset_id,
            cleaning_mode="guided",
            actions=applied_actions,
            report={
                "action_reports": [
                    action["report"]
                    for action in applied_actions
                ],
                "needs_confirmation": needs_confirmation
            },
            rows_before=len(dataframe),
            rows_after=len(cleaned_dataframe),
            columns_before=len(dataframe.columns),
            columns_after=len(cleaned_dataframe.columns)
        )

        return {

            "dataset_id": dataset_id,

            "status": "success",

            "applied": True,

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

            "download_available": True,

        }

    except HTTPException:
        raise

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
        ) from error


# =========================================================
# GUIDED CLEANING - DOWNLOAD
# =========================================================

@router.get("/datasets/{dataset_id}/cleaning/download")
def download_cleaned_dataset(
    dataset_id: str,
    session_id: str = Depends(get_current_session),
):

    storage_path = get_dataset_storage_path(
        session_id,
        dataset_id
    )

    try:

        file_content = supabase_storage_service.download_file(
            f"{storage_path}/cleaned.csv"
        )

    except Exception as error:

        raise HTTPException(
            status_code=404,
            detail="Cleaned dataset not found. Apply cleaning first."
        ) from error

    original_filename = get_dataset_original_filename(
        session_id,
        dataset_id
    )

    dataset_name = original_filename.rsplit(".", 1)[0]

    return Response(
        content=file_content,
        media_type="text/csv",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{dataset_name}_cleaned.csv"'
            )
        }
    )

# import json
# import pandas as pd

# from fastapi import APIRouter, Depends, HTTPException, Body
# from fastapi.responses import FileResponse
# from pydantic import BaseModel, Field

# from app.dependencies import get_current_session
# from app.services.storage_service import get_dataset_path

# from app.services.cleaner import (
#     generate_cleaning_suggestions,
#     build_auto_cleaning_plan,
#     execute_cleaning_with_snapshots,
#     execute_review_actions,
#     execute_cleaning_plan,
# )


# router = APIRouter()


# class ReviewActionsRequest(BaseModel):
#     approved_action_ids: list[str] = Field(default_factory=list)


# # =========================================================
# # COMMON HELPER FUNCTIONS
# # =========================================================

# def read_original_dataset(dataset_path):

#     original_file = dataset_path / "original.csv"

#     if not original_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Original dataset not found"
#         )

#     try:
#         return pd.read_csv(original_file)

#     except (
#         pd.errors.EmptyDataError,
#         pd.errors.ParserError,
#         UnicodeDecodeError,
#         OSError,
#     ):
#         raise HTTPException(
#             status_code=400,
#             detail="Unable to read dataset"
#         )


# # =========================================================
# # GUIDED CLEANING HELPERS
# # =========================================================

# def suggestion_key(item):

#     return (
#         item.get("type"),
#         item.get("column"),
#         item.get("recommended_action"),
#     )


# def verify_selected_suggestions(dataframe, selected_suggestions):

#     if not selected_suggestions:
#         raise HTTPException(
#             status_code=400,
#             detail="Select at least one recommendation"
#         )

#     current_suggestions = generate_cleaning_suggestions(
#         dataframe
#     )

#     available_suggestions = {
#         suggestion_key(item): item
#         for item in current_suggestions
#     }

#     verified_suggestions = []

#     for selected in selected_suggestions:

#         if not isinstance(selected, dict):
#             raise HTTPException(
#                 status_code=400,
#                 detail="Invalid recommendation"
#             )

#         actual_suggestion = available_suggestions.get(
#             suggestion_key(selected)
#         )

#         if actual_suggestion is None:
#             raise HTTPException(
#                 status_code=400,
#                 detail="A selected recommendation is no longer valid"
#             )

#         verified_suggestions.append(
#             actual_suggestion
#         )

#     return verified_suggestions


# def make_preview_snapshot(dataframe):

#     preview = dataframe.head(12)

#     return {
#         "rows": int(len(dataframe)),

#         "columns_count": int(len(dataframe.columns)),

#         "columns": [
#             str(column)
#             for column in dataframe.columns
#         ],

#         "preview_row_ids": json.loads(
#             pd.Series(preview.index).to_json(
#                 orient="values"
#             )
#         ),

#         "preview_rows": json.loads(
#             preview.to_json(
#                 orient="records",
#                 date_format="iso"
#             )
#         ),
#     }


# def compare_snapshots(before, after):

#     common_columns = [
#         column
#         for column in before.columns
#         if column in after.columns
#     ]

#     shared_indices = before.index.intersection(
#         after.index
#     )

#     changed_cells = []
#     total_changed_cells = 0

#     for column in common_columns:

#         old_values = before.loc[
#             shared_indices, column
#         ].astype("string")

#         new_values = after.loc[
#             shared_indices, column
#         ].astype("string")

#         changed = (
#             old_values.fillna("<NULL>") !=
#             new_values.fillna("<NULL>")
#         )

#         changed_indices = changed[changed].index

#         total_changed_cells += len(changed_indices)

#         for row_id in changed_indices[:100]:

#             old_value = before.at[row_id, column]
#             new_value = after.at[row_id, column]

#             changed_cells.append({
#                 "row_id": str(row_id),

#                 "column": str(column),

#                 "old_value": json.loads(
#                     pd.Series([old_value]).to_json(
#                         orient="values"
#                     )
#                 )[0],

#                 "new_value": json.loads(
#                     pd.Series([new_value]).to_json(
#                         orient="values"
#                     )
#                 )[0],
#             })

#     added_columns = [
#         str(column)
#         for column in after.columns
#         if column not in before.columns
#     ]

#     removed_columns = [
#         str(column)
#         for column in before.columns
#         if column not in after.columns
#     ]

#     removed_row_ids = [
#         str(row_id)
#         for row_id in before.index.difference(
#             after.index
#         )[:100]
#     ]

#     return {
#         "rows_removed": int(
#             len(before) - len(after)
#         ),

#         "removed_row_ids": removed_row_ids,

#         "columns_added": added_columns,

#         "columns_removed": removed_columns,

#         "changed_cells": changed_cells,

#         "total_changed_cells": int(total_changed_cells),
#     }


# # =========================================================
# # EXECUTE ONE GUIDED CLEANING SUGGESTION
# # =========================================================

# def execute_one_suggestion(dataframe, suggestion):

#     # Unsafe suggestions require explicit user approval.
#     # Once accepted, execute the corresponding review action.

#     if suggestion.get("safe_for_auto") is False:

#         try:
#             cleaned_dataframe, review_report = (
#                 execute_review_actions(
#                     dataframe,
#                     [suggestion],
#                     [suggestion["id"]],
#                 )
#             )

#         except (ValueError, TypeError, KeyError) as exc:
#             raise HTTPException(
#                 status_code=400,
#                 detail=str(exc)
#             )

#         return (
#             cleaned_dataframe,
#             review_report,
#             [],
#             True,
#         )

#     # Safe suggestions use the automatic cleaning plan.

#     plan, needs_confirmation = build_auto_cleaning_plan(
#         [suggestion]
#     )

#     has_operations = any([
#         bool(plan.get("conversions")),
#         bool(plan.get("normalize_text_columns")),
#         bool(plan.get("drop_duplicates")),
#         bool(plan.get("drop_columns")),
#         bool(plan.get("impute_columns")),
#     ])

#     if not has_operations:

#         return (
#             dataframe.copy(),
#             {},
#             needs_confirmation,
#             False,
#         )

#     try:
#         cleaned_dataframe, report = execute_cleaning_plan(
#             dataframe,
#             plan,
#         )

#     except (ValueError, TypeError, KeyError) as exc:
#         raise HTTPException(
#             status_code=400,
#             detail=str(exc)
#         )

#     return (
#         cleaned_dataframe,
#         report,
#         needs_confirmation,
#         True,
#     )


# # =========================================================
# # GET CLEANING SUGGESTIONS
# # =========================================================

# @router.get("/datasets/{dataset_id}/cleaning/suggestions")
# def get_cleaning_suggestions(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     dataframe = read_original_dataset(
#         dataset_path
#     )

#     suggestions = generate_cleaning_suggestions(
#         dataframe
#     )

#     return {
#         "dataset_id": dataset_id,
#         "total_suggestions": len(suggestions),
#         "suggestions": suggestions,
#     }


# # =========================================================
# # AUTO CLEANING
# # =========================================================

# @router.post("/datasets/{dataset_id}/cleaning/auto")
# def execute_auto_cleaning(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     original_file = dataset_path / "original.csv"

#     if not original_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Original dataset not found"
#         )

#     try:

#         # 1. Read original dataset
#         dataframe = pd.read_csv(original_file)

#         # 2. Detect cleaning issues
#         suggestions = generate_cleaning_suggestions(
#             dataframe
#         )

#         # 3. Build safe cleaning plan
#         plan, needs_confirmation = build_auto_cleaning_plan(
#             suggestions
#         )

#         # 4. Execute automatic operations
#         cleaned_dataframe, report, steps = (
#             execute_cleaning_with_snapshots(
#                 dataframe,
#                 plan
#             )
#         )

#         # 5. Save automatic result separately
#         auto_cleaned_file = dataset_path / "auto_cleaned.csv"
#         temporary_file = dataset_path / "auto_cleaned.tmp.csv"

#         cleaned_dataframe.to_csv(
#             temporary_file,
#             index=False
#         )

#         temporary_file.replace(auto_cleaned_file)

#         # Also save current result as cleaned.csv
#         cleaned_file = dataset_path / "cleaned.csv"
#         cleaned_temporary_file = dataset_path / "cleaned.tmp.csv"

#         cleaned_dataframe.to_csv(
#             cleaned_temporary_file,
#             index=False
#         )

#         cleaned_temporary_file.replace(cleaned_file)

#         # 6. Initial dataset snapshot
#         initial_snapshot = {
#             "rows": len(dataframe),

#             "columns": len(dataframe.columns),

#             "missing_cells": int(
#                 dataframe.isna().sum().sum()
#             ),

#             "preview": json.loads(
#                 dataframe.head(7).to_json(
#                     orient="records",
#                     date_format="iso"
#                 )
#             )
#         }

#         # 7. Return playback data
#         return {
#             "dataset_id": dataset_id,
#             "status": "success",
#             "message": "Automatic cleaning completed successfully.",
#             "cleaned_file": "cleaned.csv",
#             "total_suggestions": len(suggestions),
#             "automatic_actions": len(steps),
#             "needs_confirmation": needs_confirmation,
#             "initial_snapshot": initial_snapshot,
#             "steps": steps,
#             "rows_before": len(dataframe),
#             "rows_after": len(cleaned_dataframe),
#             "columns_before": len(dataframe.columns),
#             "columns_after": len(cleaned_dataframe.columns),
#             "report": report
#         }

#     except (
#         pd.errors.EmptyDataError,
#         pd.errors.ParserError,
#         UnicodeDecodeError,
#         OSError,
#         ValueError
#     ) as error:

#         raise HTTPException(
#             status_code=400,
#             detail=f"Automatic cleaning failed: {str(error)}"
#         )

# @router.post("/datasets/{dataset_id}/cleaning/review")
# def execute_review_cleaning(
#     dataset_id: str,
#     request: ReviewActionsRequest,
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     original_file = dataset_path / "original.csv"
#     auto_cleaned_file = dataset_path / "auto_cleaned.csv"

#     if not original_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Original dataset not found"
#         )

#     if not auto_cleaned_file.is_file():
#         raise HTTPException(
#             status_code=400,
#             detail="Run automatic cleaning before reviewing actions."
#         )

#     try:

#         # 1. Read original data to regenerate suggestions
#         original_dataframe = pd.read_csv(original_file)

#         suggestions = generate_cleaning_suggestions(
#             original_dataframe
#         )

#         # 2. Read automatic cleaning result
#         dataframe = pd.read_csv(auto_cleaned_file)

#         # 3. Get review suggestions only
#         review_suggestions = [
#             suggestion
#             for suggestion in suggestions
#             if suggestion.get("safe_for_auto") is False
#         ]

#         approved_suggestions = [
#             suggestion
#             for suggestion in review_suggestions
#             if suggestion["id"] in request.approved_action_ids
#         ]

#         rejected_actions = [
#             suggestion["id"]
#             for suggestion in review_suggestions
#             if suggestion["id"] not in request.approved_action_ids
#         ]

#         # 4. Initial snapshot
#         def make_review_snapshot(df):

#             return {
#                 "rows": len(df),

#                 "columns": len(df.columns),

#                 "missing_cells": int(
#                     df.isna().sum().sum()
#                 ),

#                 "preview": json.loads(
#                     df.head(7).to_json(
#                         orient="records",
#                         date_format="iso"
#                     )
#                 ),

#                 "row_ids": [
#                     str(index)
#                     for index in df.head(7).index
#                 ],

#                 "column_names": [
#                     str(column)
#                     for column in df.columns
#                 ],
#             }

#         initial_snapshot = make_review_snapshot(
#             dataframe
#         )

#         # 5. Execute approved actions one by one
#         current_dataframe = dataframe.copy()

#         steps = []
#         approved_reports = []

#         for index, suggestion in enumerate(
#             approved_suggestions,
#             start=1
#         ):

#             before_dataframe = current_dataframe.copy()

#             updated_dataframe, review_report = (
#                 execute_review_actions(
#                     current_dataframe,
#                     [suggestion],
#                     [suggestion["id"]]
#                 )
#             )

#             changes = compare_snapshots(
#                 before_dataframe,
#                 updated_dataframe
#             )

#             current_dataframe = updated_dataframe

#             snapshot = make_review_snapshot(
#                 current_dataframe
#             )

#             steps.append({

#                 "step": index,

#                 "suggestion": suggestion,

#                 "applied": True,

#                 "snapshot": snapshot,

#                 "preview": snapshot["preview"],

#                 "after": snapshot,

#                 "changes": changes,

#                 "report": review_report,

#             })

#             approved_reports.append({
#                 "suggestion": suggestion,
#                 "report": review_report,
#                 "applied": True,
#             })

#         cleaned_dataframe = current_dataframe

#         # 6. Save final cleaned dataset
#         cleaned_file = dataset_path / "cleaned.csv"
#         temporary_file = dataset_path / "cleaned.tmp.csv"

#         cleaned_dataframe.to_csv(
#             temporary_file,
#             index=False
#         )

#         temporary_file.replace(cleaned_file)

#         # 7. Return final result + animation steps
#         return {

#             "dataset_id": dataset_id,

#             "status": "success",

#             "message": "Review actions processed successfully.",

#             "initial_snapshot": initial_snapshot,

#             "steps": steps,

#             "approved_actions": approved_reports,

#             "rejected_actions": rejected_actions,

#             "rows_before": len(dataframe),

#             "rows_after": len(cleaned_dataframe),

#             "columns_before": len(dataframe.columns),

#             "columns_after": len(cleaned_dataframe.columns),

#             "missing_cells": int(
#                 cleaned_dataframe.isna().sum().sum()
#             ),

#             "preview": json.loads(
#                 cleaned_dataframe.head(7).to_json(
#                     orient="records",
#                     date_format="iso"
#                 )
#             ),

#             "cleaned_file": "cleaned.csv"
#         }

#     except (
#         pd.errors.EmptyDataError,
#         pd.errors.ParserError,
#         UnicodeDecodeError,
#         OSError,
#         ValueError,
#         TypeError,
#         KeyError
#     ) as error:

#         raise HTTPException(
#             status_code=400,
#             detail=f"Review cleaning failed: {str(error)}"
#         )


# # =========================================================
# # GUIDED CLEANING - PREVIEW
# # =========================================================

# @router.post("/datasets/{dataset_id}/cleaning/preview")
# def preview_guided_cleaning(
#     dataset_id: str,
#     selected_suggestions: list[dict] = Body(...),
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     try:

#         dataframe = read_original_dataset(
#             dataset_path
#         )

#         verified_suggestions = verify_selected_suggestions(
#             dataframe,
#             selected_suggestions
#         )

#         initial_snapshot = make_preview_snapshot(
#             dataframe
#         )

#         current_dataframe = dataframe.copy()

#         steps = []

#         for index, suggestion in enumerate(
#             verified_suggestions,
#             start=1
#         ):

#             before_dataframe = current_dataframe.copy()

#             updated_dataframe, report, needs_confirmation, applied = (
#                 execute_one_suggestion(
#                     current_dataframe,
#                     suggestion
#                 )
#             )

#             changes = compare_snapshots(
#                 before_dataframe,
#                 updated_dataframe
#             )

#             steps.append({

#                 "step": index,

#                 "suggestion": suggestion,

#                 "applied": applied,

#                 "before": make_preview_snapshot(
#                     before_dataframe
#                 ),

#                 "after": make_preview_snapshot(
#                     updated_dataframe
#                 ),

#                 "changes": changes,

#                 "report": report,

#                 "needs_confirmation": needs_confirmation,

#             })

#             # Important: update dataset before next operation.
#             current_dataframe = updated_dataframe

#         return {

#             "dataset_id": dataset_id,

#             "initial": initial_snapshot,

#             "steps": steps,

#             "final": make_preview_snapshot(
#                 current_dataframe
#             ),

#         }

#     except (
#         pd.errors.EmptyDataError,
#         pd.errors.ParserError,
#         UnicodeDecodeError,
#         OSError,
#         ValueError
#     ) as error:

#         raise HTTPException(
#             status_code=400,
#             detail=f"Cleaning preview failed: {str(error)}"
#         )


# # =========================================================
# # GUIDED CLEANING - APPLY
# # =========================================================

# @router.post("/datasets/{dataset_id}/cleaning/apply")
# def apply_guided_cleaning(
#     dataset_id: str,
#     selected_suggestions: list[dict] = Body(...),
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     try:

#         # Always start from original dataset
#         dataframe = read_original_dataset(
#             dataset_path
#         )

#         verified_suggestions = verify_selected_suggestions(
#             dataframe,
#             selected_suggestions
#         )

#         cleaned_dataframe = dataframe.copy()

#         applied_actions = []
#         needs_confirmation = []

#         # Apply selected suggestions one by one
#         for suggestion in verified_suggestions:

#             updated_dataframe, report, confirmation, applied = (
#                 execute_one_suggestion(
#                     cleaned_dataframe,
#                     suggestion
#                 )
#             )

#             needs_confirmation.extend(
#                 confirmation
#             )

#             if applied:

#                 cleaned_dataframe = updated_dataframe

#                 applied_actions.append({

#                     "suggestion": suggestion,

#                     "report": report,

#                     "applied": True,

#                 })

#         # No operations could be applied
#         if not applied_actions:

#             return {

#                 "dataset_id": dataset_id,

#                 "status": "manual_review_required",

#                 "message": (
#                     "Selected suggestions require manual review."
#                 ),

#                 "needs_confirmation": needs_confirmation,

#                 "applied_actions": [],

#                 "download_available": False,

#             }

#         # Save final cleaned dataset separately
#         cleaned_file = dataset_path / "cleaned.csv"
#         temporary_file = dataset_path / "cleaned.tmp.csv"

#         cleaned_dataframe.to_csv(
#             temporary_file,
#             index=False
#         )

#         temporary_file.replace(cleaned_file)

#         return {

#             "dataset_id": dataset_id,

#             "status": "success",

#             "applied": True,

#             "message": "Guided cleaning applied successfully.",

#             "applied_actions": applied_actions,

#             "needs_confirmation": needs_confirmation,

#             "rows_before": len(dataframe),

#             "rows_after": len(cleaned_dataframe),

#             "columns_before": len(dataframe.columns),

#             "columns_after": len(cleaned_dataframe.columns),

#             "missing_cells": int(
#                 cleaned_dataframe.isna().sum().sum()
#             ),

#             "preview": json.loads(
#                 cleaned_dataframe.head(7).to_json(
#                     orient="records",
#                     date_format="iso"
#                 )
#             ),

#             "cleaned_file": "cleaned.csv",

#             "download_available": True,

#         }

#     except (
#         pd.errors.EmptyDataError,
#         pd.errors.ParserError,
#         UnicodeDecodeError,
#         OSError,
#         ValueError
#     ) as error:

#         raise HTTPException(
#             status_code=400,
#             detail=f"Guided cleaning failed: {str(error)}"
#         )


# # =========================================================
# # GUIDED CLEANING - DOWNLOAD
# # =========================================================

# @router.get("/datasets/{dataset_id}/cleaning/download")
# def download_cleaned_dataset(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session),
# ):

#     dataset_path = get_dataset_path(
#         session_id,
#         dataset_id
#     )

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     cleaned_file = dataset_path / "cleaned.csv"

#     if not cleaned_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Cleaned dataset not found. Apply cleaning first."
#         )

#     return FileResponse(
#         path=cleaned_file,
#         filename="cleaned.csv",
#         media_type="text/csv"
#     )