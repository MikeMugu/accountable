"""Row-level security on every table in Postgres, with no policies (R-DEPLOY-6).

Supabase's Data API reaches tables in `public` with the publishable key. With RLS on and no
policies it can read and write nothing. The backend connects as the tables' owner, which RLS
doesn't apply to, so the app is unaffected. SQLite has no RLS, so there this does nothing.

Revision ID: 0003
Revises: 0002
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = (
    "organizations",
    "contacts",
    "deals",
    "activities",
    "events",
    "users",
    "alembic_version",
)


def _set_rls(action: str) -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(f'ALTER TABLE "{table}" {action} ROW LEVEL SECURITY')


def upgrade() -> None:
    _set_rls("ENABLE")


def downgrade() -> None:
    _set_rls("DISABLE")
