"""SQLAlchemy model for dataset cleaning history."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    Uuid,
    JSON,
    func
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# Use JSONB in PostgreSQL and JSON in SQLite
JSON_TYPE = JSON().with_variant(JSONB, "postgresql")


class CleaningHistory(Base):
    __tablename__ = "cleaning_history"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid4())
    )

    dataset_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("datasets.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    cleaning_mode: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    actions: Mapped[list] = mapped_column(
        JSON_TYPE,
        nullable=False
    )

    report: Mapped[dict] = mapped_column(
        JSON_TYPE,
        nullable=False
    )

    rows_before: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    rows_after: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    columns_before: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    columns_after: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )