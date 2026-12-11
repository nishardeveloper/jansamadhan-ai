"""Store complainant phone and complaint submission IP."""
from alembic import op
import sqlalchemy as sa

revision = "20261211_complaint_contact"
down_revision = "20261210_follow_requests"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.add_column("grievances", sa.Column("complaint_phone", sa.String(length=20), nullable=True))
    op.add_column("grievances", sa.Column("submission_ip", sa.String(length=64), nullable=True))

def downgrade() -> None:
    op.drop_column("grievances", "submission_ip")
    op.drop_column("grievances", "complaint_phone")
