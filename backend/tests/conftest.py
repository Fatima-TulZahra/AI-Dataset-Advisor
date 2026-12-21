"""Isolated database and storage configuration for tests."""

import pytest

from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app import dependencies
from app.models import User, Session, Dataset, CleaningHistory, AuditLog, SupportTicket

from app.services import session_service
from app.services import auth_service
from app.services import supabase_storage_service

from app.routers import (
    auth,
    session as session_router,
    datasets,
    profiling,
    cleaning,
    admin,
    support,
)


@pytest.fixture(autouse=True)
def isolated_database(monkeypatch):
    """Use an isolated in-memory SQLite database for every test."""

    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    TestSessionLocal = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False
    )

    Base.metadata.create_all(
        bind=test_engine,
        tables=[
            User.__table__,
            Session.__table__,
            Dataset.__table__,
            CleaningHistory.__table__,
            AuditLog.__table__,
            SupportTicket.__table__
        ]
    )

    monkeypatch.setattr(
        session_service,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        dependencies,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        datasets,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        auth_service,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        auth,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        session_router,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        profiling, 
        "SessionLocal", 
        TestSessionLocal
    )

    monkeypatch.setattr(
        cleaning,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        admin,
        "SessionLocal",
        TestSessionLocal
    )

    monkeypatch.setattr(
        support,
        "SessionLocal",
        TestSessionLocal
    )

    yield

    test_engine.dispose()


@pytest.fixture(autouse=True)
def isolated_supabase_storage(monkeypatch):
    """Simulate Supabase Storage using an in-memory dictionary."""

    fake_storage = {}

    def fake_upload(storage_path, file_content, content_type, upsert=False):
        fake_storage[storage_path] = file_content
        return {"path": storage_path}

    def fake_download(storage_path):
        if storage_path not in fake_storage:
            raise FileNotFoundError(storage_path)

        return fake_storage[storage_path]

    def fake_delete(storage_path):
        fake_storage.pop(storage_path, None)
        return {"deleted": [storage_path]}

    monkeypatch.setattr(
        supabase_storage_service,
        "upload_file",
        fake_upload
    )

    monkeypatch.setattr(
        supabase_storage_service,
        "download_file",
        fake_download
    )

    monkeypatch.setattr(
        supabase_storage_service,
        "delete_file",
        fake_delete
    )

@pytest.fixture
def fake_supabase_storage(monkeypatch):
    """Simulate Supabase Storage using an accessible dictionary."""

    fake_storage = {}

    def fake_upload(storage_path, file_content, content_type, upsert=False):
        fake_storage[storage_path] = file_content
        return {"path": storage_path}

    def fake_download(storage_path):
        if storage_path not in fake_storage:
            raise FileNotFoundError(storage_path)

        return fake_storage[storage_path]

    def fake_delete(storage_path):
        fake_storage.pop(storage_path, None)
        return {"deleted": [storage_path]}

    monkeypatch.setattr(
        supabase_storage_service,
        "upload_file",
        fake_upload
    )

    monkeypatch.setattr(
        supabase_storage_service,
        "download_file",
        fake_download
    )

    monkeypatch.setattr(
        supabase_storage_service,
        "delete_file",
        fake_delete
    )

    return fake_storage


@pytest.fixture(autouse=True)
def isolated_supabase_storage(fake_supabase_storage):
    """Activate isolated fake storage for every test."""
    pass
