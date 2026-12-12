"""Dataset profiling routes using Supabase Storage."""

from io import BytesIO

import pandas as pd

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from app.database import SessionLocal
from app.dependencies import get_current_session
from app.models import Dataset

from app.services import supabase_storage_service
from app.services.profiler import profile_dataset


router = APIRouter()


@router.get("/datasets/{dataset_id}/profile")
def get_dataset_profile(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    db = SessionLocal()

    try:
        # 1. Find dataset belonging to current session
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

        # 2. Download original CSV from Supabase Storage
        original_storage_path = (
            f"{dataset.storage_path}/original.csv"
        )

        try:
            file_content = supabase_storage_service.download_file(
                original_storage_path
            )

        except Exception as error:
            raise HTTPException(
                status_code=404,
                detail="Original dataset not found. Please select an Excel sheet first."
            ) from error

        # 3. Read CSV in memory
        try:
            dataframe = pd.read_csv(
                BytesIO(file_content)
            )

        except (
            pd.errors.EmptyDataError,
            pd.errors.ParserError,
            UnicodeDecodeError,
            OSError
        ) as error:
            raise HTTPException(
                status_code=400,
                detail="Unable to read dataset"
            ) from error

        # 4. Generate profile
        profile = profile_dataset(dataframe)

        # 5. Return profiling results
        return profile

    finally:
        db.close()


# from fastapi import APIRouter, Depends, HTTPException

# import pandas as pd

# from app.dependencies import get_current_session
# from app.services.storage_service import get_dataset_path
# from app.services.profiler import profile_dataset


# router = APIRouter()

# @router.get("/datasets/{dataset_id}/profile")
# def get_dataset_profile(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session)
# ):
#     # 1. Get dataset folder
#     dataset_path = get_dataset_path(session_id, dataset_id)

#     if dataset_path is None:
#         raise HTTPException(
#             status_code=404,
#             detail="Dataset not found"
#         )

#     # 2. Locate original dataset
#     original_file = dataset_path / "original.csv"

#     if not original_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Original dataset not found. Please select an Excel sheet first."
#         )

#     # 3. Read original dataset
#     try:
#         dataframe = pd.read_csv(original_file)

#     except (pd.errors.EmptyDataError,pd.errors.ParserError,UnicodeDecodeError,OSError):
#         raise HTTPException(
#             status_code=400,
#             detail="Unable to read dataset"
#         )

#     # 4. Generate profile
#     profile = profile_dataset(dataframe)

#     # 5. Return profiling results
#     return profile
