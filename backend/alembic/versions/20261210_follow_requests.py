"""Add follow requests for social connections

Revision ID: 20261210_follow_requests
Revises: 20261210_social_chat
"""
from alembic import op
import sqlalchemy as sa

revision = "20261210_follow_requests"
down_revision = "20261210_social_chat"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "follow_requests",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("requester_id", sa.String(), nullable=False),
        sa.Column("target_id", sa.String(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["requester_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["target_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("requester_id", "target_id", name="uq_follow_request_pair"),
    )
    op.create_index("ix_follow_requests_requester_id", "follow_requests", ["requester_id"])
    op.create_index("ix_follow_requests_target_id", "follow_requests", ["target_id"])
    op.create_index("ix_follow_requests_status", "follow_requests", ["status"])


def downgrade() -> None:
    op.drop_index("ix_follow_requests_status", table_name="follow_requests")
    op.drop_index("ix_follow_requests_target_id", table_name="follow_requests")
    op.drop_index("ix_follow_requests_requester_id", table_name="follow_requests")
    op.drop_table("follow_requests")
