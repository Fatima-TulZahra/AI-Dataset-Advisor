"""Preserve datasets after session deletion.

Revision ID: preserve_datasets_001
Revises: c83ee163bc36
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "preserve_datasets_001"
down_revision: Union[str, Sequence[str], None] = "c83ee163bc36"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Allow datasets to exist without an active session.
    op.alter_column(
        "datasets",
        "session_id",
        existing_type=sa.Uuid(as_uuid=False),
        nullable=True
    )

    # Remove the old CASCADE foreign key.
    op.drop_constraint(
        "datasets_session_id_fkey",
        "datasets",
        type_="foreignkey"
    )

    # Preserve datasets when their session is deleted.
    op.create_foreign_key(
        "datasets_session_id_fkey",
        "datasets",
        "sessions",
        ["session_id"],
        ["id"],
        ondelete="SET NULL"
    )


def downgrade() -> None:
    # Restore CASCADE behavior.
    op.drop_constraint(
        "datasets_session_id_fkey",
        "datasets",
        type_="foreignkey"
    )

    op.create_foreign_key(
        "datasets_session_id_fkey",
        "datasets",
        "sessions",
        ["session_id"],
        ["id"],
        ondelete="CASCADE"
    )