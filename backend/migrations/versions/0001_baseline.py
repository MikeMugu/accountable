"""The schema as it was before migrations: organizations, contacts, deals, activities, events.

Revision ID: 0001
Revises:
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

STAGE_CHECK = "IN ('new','qualified','proposal','negotiation','won','lost')"


def _stamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.String, nullable=False),
        sa.Column("updated_at", sa.String, nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("website", sa.String),
        sa.Column("industry", sa.String),
        sa.Column("notes", sa.Text),
        *_stamps(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("email", sa.String),
        sa.Column("phone", sa.String),
        sa.Column("job_title", sa.String),
        sa.Column("status", sa.String, nullable=False),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        *_stamps(),
        sa.CheckConstraint("status IN ('lead','qualified','customer')", name="contact_status"),
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("stage", sa.String, nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.String),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("furthest_stage", sa.String, nullable=False),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        *_stamps(),
        sa.CheckConstraint(f"stage {STAGE_CHECK}", name="deal_stage"),
        sa.CheckConstraint(f"furthest_stage {STAGE_CHECK}", name="deal_furthest_stage"),
        sa.CheckConstraint("value >= 0", name="deal_value"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String, nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.String, nullable=False),
        sa.Column("follow_up_date", sa.String),
        sa.Column("done", sa.Integer, nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        *_stamps(),
        sa.CheckConstraint("type IN ('note','call','email')", name="activity_type"),
        sa.CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activity_link"),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_follow_up_date", "activities", ["follow_up_date"])
    op.create_table(
        "events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("kind", sa.String, nullable=False),
        sa.Column("occurred_at", sa.String, nullable=False),
        sa.Column("from_stage", sa.String),
        sa.Column("to_stage", sa.String),
        sa.Column("previous_status", sa.String),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        *_stamps(),
        sa.CheckConstraint(
            "kind IN ('stage_changed','became_customer','customer_reverted')", name="event_kind"
        ),
    )
    op.create_index("ix_events_deal_id", "events", ["deal_id"])
    op.create_index("ix_events_contact_id", "events", ["contact_id"])


def downgrade() -> None:
    for table in ("events", "activities", "deals", "contacts", "organizations"):
        op.drop_table(table)
