"""People, and who added and last changed each record (R-WHO-1, R-WHO-5).

Records that existed before this change are given to the Sample data user.

Revision ID: 0002
Revises: 0001
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
WHO = ("created_by", "updated_by")
SAMPLE_DATA_ID = "sample-data"


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("email", sa.String),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("created_at", sa.String, nullable=False),
        sa.Column("updated_at", sa.String, nullable=False),
    )
    stamp = "1970-01-01T00:00:00Z"
    op.bulk_insert(
        users,
        [
            {
                "id": SAMPLE_DATA_ID,
                "email": None,
                "name": "Sample data",
                "created_at": stamp,
                "updated_at": stamp,
            }
        ],
    )
    for table in RECORD_TABLES:
        _add_who(table)


def _add_who(table: str) -> None:
    for column in WHO:
        op.add_column(table, sa.Column(column, sa.String, nullable=True))
    op.execute(
        sa.table(table, *(sa.column(c) for c in WHO))
        .update()
        .values(created_by=SAMPLE_DATA_ID, updated_by=SAMPLE_DATA_ID)
    )
    with op.batch_alter_table(table) as batch:
        for column in WHO:
            batch.alter_column(column, existing_type=sa.String, nullable=False)
            batch.create_foreign_key(f"fk_{table}_{column}_users", "users", [column], ["id"])


def downgrade() -> None:
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in WHO:
                batch.drop_constraint(f"fk_{table}_{column}_users", type_="foreignkey")
                batch.drop_column(column)
    op.drop_table("users")
