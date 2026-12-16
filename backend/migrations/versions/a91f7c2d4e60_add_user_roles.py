"""Add role to users."""

from alembic import op
import sqlalchemy as sa

revision = "a91f7c2d4e60"
down_revision = "preserve_datasets_001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "role",
            sa.String(length=20),
            nullable=False,
            server_default="user"
        )
    )


def downgrade() -> None:
    op.drop_column("users", "role")
