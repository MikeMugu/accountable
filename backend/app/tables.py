"""SQLAlchemy Core table definitions. Every change here comes with a migration in backend/migrations/."""

from datetime import UTC, datetime

from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

metadata = MetaData()


def now_iso() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _stamps() -> list[Column]:
    return [
        Column("created_at", String, nullable=False, default=now_iso),
        Column("updated_at", String, nullable=False, default=now_iso, onupdate=now_iso),
    ]


def _who(table: str) -> list[Column]:
    """Who added the row and who last changed it (R-WHO-1)."""
    return [
        Column(
            "created_by",
            String,
            ForeignKey("users.id", name=f"fk_{table}_created_by_users"),
            nullable=False,
        ),
        Column(
            "updated_by",
            String,
            ForeignKey("users.id", name=f"fk_{table}_updated_by_users"),
            nullable=False,
        ),
    ]


users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),  # the Supabase user id, or 'sample-data'
    Column("email", String),
    Column("name", String, nullable=False),
    *_stamps(),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_stamps(),
    *_who("organizations"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    *_stamps(),
    *_who("contacts"),
    CheckConstraint("status IN ('lead','qualified','customer')", name="contact_status"),
    Index("ix_contacts_organization_id", "organization_id"),
)

STAGE_CHECK = "IN ('new','qualified','proposal','negotiation','won','lost')"

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", String),
    Column("position", Integer, nullable=False),
    Column("furthest_stage", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    *_stamps(),
    *_who("deals"),
    CheckConstraint(f"stage {STAGE_CHECK}", name="deal_stage"),
    CheckConstraint(f"furthest_stage {STAGE_CHECK}", name="deal_furthest_stage"),
    CheckConstraint("value >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Integer, nullable=False, default=0),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    *_stamps(),
    *_who("activities"),
    CheckConstraint("type IN ('note','call','email')", name="activity_type"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activity_link"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_follow_up_date", "follow_up_date"),
)

events = Table(
    "events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String, nullable=False),
    Column("occurred_at", String, nullable=False),
    Column("from_stage", String),
    Column("to_stage", String),
    Column("previous_status", String),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    *_stamps(),
    CheckConstraint(
        "kind IN ('stage_changed','became_customer','customer_reverted')", name="event_kind"
    ),
    Index("ix_events_deal_id", "deal_id"),
    Index("ix_events_contact_id", "contact_id"),
)
