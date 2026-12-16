"""Supabase Storage client and file operations."""

from functools import lru_cache

from supabase import create_client, Client

from app.config import (
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    SUPABASE_BUCKET
)


@lru_cache(maxsize=1)
def get_supabase_client() -> Client:
    """Create and reuse Supabase client."""

    if not SUPABASE_URL or not SUPABASE_SECRET_KEY:
        raise RuntimeError(
            "Supabase credentials are missing from .env"
        )

    return create_client(
        SUPABASE_URL,
        SUPABASE_SECRET_KEY
    )


def get_storage_bucket():
    """Get the configured private storage bucket."""

    client = get_supabase_client()

    return client.storage.from_(SUPABASE_BUCKET)

def upload_file(
    storage_path: str,
    file_content: bytes,
    content_type: str,
    upsert: bool = False
):
    """Upload or overwrite a file in Supabase Storage."""
    bucket = get_storage_bucket()
    return bucket.upload(
        path=storage_path,
        file=file_content,
        file_options={
            "content-type": content_type,
            #"upsert": "true"
            "upsert": str(upsert).lower()
        }
    )

def download_file(storage_path: str) -> bytes:
    """Download a file from Supabase Storage."""

    bucket = get_storage_bucket()

    return bucket.download(storage_path)


def delete_file(storage_path: str):
    """Delete a file from Supabase Storage."""

    bucket = get_storage_bucket()

    return bucket.remove([storage_path])