"""Persist complaint evidence bytes in PostgreSQL for durable storage."""
from alembic import op
import sqlalchemy as sa

revision = "20261212_grievance_image_data"
down_revision = "20261211_complaint_contact"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.add_column("grievances", sa.Column("image_data", sa.LargeBinary(), nullable=True))
    op.add_column("grievances", sa.Column("image_content_type", sa.String(length=50), nullable=True))

def downgrade() -> None:
    op.drop_column("grievances", "image_content_type")
    op.drop_column("grievances", "image_data")
