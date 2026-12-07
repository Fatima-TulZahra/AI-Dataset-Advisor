from fastapi import APIRouter, Depends, HTTPException

import pandas as pd

from app.dependencies import get_current_session
from app.services.storage_service import get_dataset_path
from app.services.cleaner import generate_cleaning_suggestions


router = APIRouter()


@router.get("/datasets/{dataset_id}/cleaning/suggestions")
def get_cleaning_suggestions(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    # 1. Get dataset folder
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    # 2. Locate original dataset
    original_file = dataset_path / "original.csv"

    if not original_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original dataset not found"
        )

    # 3. Read original dataset
    try:
        dataframe = pd.read_csv(original_file)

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

    # 4. Generate cleaning suggestions
    suggestions = generate_cleaning_suggestions(dataframe)

    # 5. Return suggestions
    return {
        "dataset_id": dataset_id,
        "total_suggestions": len(suggestions),
        "suggestions": suggestions
    }