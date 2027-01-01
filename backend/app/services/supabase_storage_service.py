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

def list_files_recursive(folder_path: str):
    """List all files inside a Supabase Storage folder recursively."""

    bucket = get_storage_bucket()
    file_paths = []

    def scan_folder(current_path):
        offset = 0
        limit = 100

        while True:
            items = bucket.list(
                current_path,
                {
                    "limit": limit,
                    "offset": offset
                }
            )

            if not items:
                break

            for item in items:
                name = item.get("name")

                if not name:
                    continue

                item_path = f"{current_path}/{name}"

                # Supabase folders have no file ID.
                if item.get("id") is None:
                    scan_folder(item_path)
                else:
                    file_paths.append(item_path)

            if len(items) < limit:
                break

            offset += limit

    scan_folder(folder_path)

    return file_paths


def delete_folder(folder_path: str):
    """Delete all files inside a Supabase Storage folder."""

    bucket = get_storage_bucket()

    file_paths = list_files_recursive(folder_path)

    if not file_paths:
        return 0

    # Delete files in batches.
    for index in range(0, len(file_paths), 100):
        batch = file_paths[index:index + 100]
        bucket.remove(batch)

    return len(file_paths)