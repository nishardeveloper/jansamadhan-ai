"""Add admin login audit history

Revision ID: 20261210_login_audit
Revises: 5e79135b593c
"""
from alembic import op
import sqlalchemy as sa

revision = "20261210_login_audit"
down_revision = "5e79135b593c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "login_history",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("user_agent", sa.String(length=300), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_login_history_user_id", "login_history", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_login_history_user_id", table_name="login_history")
    op.drop_table("login_history")
