from fastapi import APIRouter, Depends, HTTPException

import pandas as pd

from app.dependencies import get_current_session
from app.services.storage_service import get_dataset_path
from app.services.profiler import profile_dataset


router = APIRouter()

@router.get("/datasets/{dataset_id}/profile")
def get_dataset_profile(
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
            detail="Original dataset not found. Please select an Excel sheet first."
        )

    # 3. Read original dataset
    try:
        dataframe = pd.read_csv(original_file)

    except (pd.errors.EmptyDataError,pd.errors.ParserError,UnicodeDecodeError,OSError):
        raise HTTPException(
            status_code=400,
            detail="Unable to read dataset"
        )

    # 4. Generate profile
    profile = profile_dataset(dataframe)

    # 5. Return profiling results
    return profile