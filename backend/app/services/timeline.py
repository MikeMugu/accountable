"""Timelines: activities and system entries merged, newest first (R-ACT-2, R-ACT-3, R-STG-3)."""

from typing import Any

from sqlalchemy import Connection, select

from ..stages import LABELS
from ..tables import activities, contacts, deals, events
from .common import get_row, who_columns


def _ref(row: Any, prefix: str) -> dict[str, Any] | None:
    if row[f"{prefix}_id"] is None or row[f"{prefix}_name"] is None:
        return None
    return {"id": row[f"{prefix}_id"], "name": row[f"{prefix}_name"]}


def event_text(
    kind: str, from_stage: str | None, to_stage: str | None, deal_name: str | None
) -> str:
    deal = deal_name or "a deleted deal"
    if kind == "stage_changed":
        if from_stage is None or to_stage is None:
            raise ValueError("A stage change needs both stages")
        return f"Moved from {LABELS[from_stage]} to {LABELS[to_stage]}"
    if kind == "became_customer":
        return f"Became a customer (deal: {deal})"
    return f"No longer a customer (deal reopened: {deal})"


def _activities_query():
    joined, names = who_columns(
        activities,
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        ),
    )
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        *names,
    ).select_from(joined)


def _events_query():
    return select(
        events,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        events.outerjoin(contacts, events.c.contact_id == contacts.c.id).outerjoin(
            deals, events.c.deal_id == deals.c.id
        )
    )


def _activity_entry(row: Any) -> dict[str, Any]:
    return {
        "key": f"a{row['id']}",
        "kind": "activity",
        "id": row["id"],
        "type": row["type"],
        "text": row["description"],
        "occurred_at": row["occurred_at"],
        "follow_up_date": row["follow_up_date"],
        "done": bool(row["done"]),
        "contact": _ref(row, "contact"),
        "deal": _ref(row, "deal"),
        "created_at": row["created_at"],
        "created_by_name": row["created_by_name"],
        "updated_at": row["updated_at"],
        "updated_by_name": row["updated_by_name"],
    }


def _event_entry(row: Any) -> dict[str, Any]:
    return {
        "key": f"e{row['id']}",
        "kind": "event",
        "id": row["id"],
        "type": row["kind"],
        "text": event_text(row["kind"], row["from_stage"], row["to_stage"], row["deal_name"]),
        "occurred_at": row["occurred_at"],
        "follow_up_date": None,
        "done": None,
        "contact": _ref(row, "contact"),
        "deal": _ref(row, "deal"),
    }


def _merge(activity_rows: Any, event_rows: Any, limit: int | None = None) -> list[dict[str, Any]]:
    entries = [_activity_entry(r) for r in activity_rows] + [_event_entry(r) for r in event_rows]
    entries.sort(key=lambda e: (e["occurred_at"], e["kind"] == "event", e["id"]), reverse=True)
    return entries[:limit] if limit else entries


def for_contact(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    get_row(conn, contacts, contact_id, "Contact")
    acts = conn.execute(_activities_query().where(activities.c.contact_id == contact_id)).mappings()
    evts = conn.execute(
        _events_query().where(
            events.c.contact_id == contact_id,
            events.c.kind.in_(["became_customer", "customer_reverted"]),
        )
    ).mappings()
    return _merge(acts, evts)


def for_deal(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    get_row(conn, deals, deal_id, "Deal")
    acts = conn.execute(_activities_query().where(activities.c.deal_id == deal_id)).mappings()
    evts = conn.execute(
        _events_query().where(events.c.deal_id == deal_id, events.c.kind == "stage_changed")
    ).mappings()
    return _merge(acts, evts)


def recent(conn: Connection, limit: int = 10) -> list[dict[str, Any]]:
    """The newest activities and system entries across everything (R-DASH-7)."""
    newest_first = lambda table: (table.c.occurred_at.desc(), table.c.id.desc())
    acts = conn.execute(
        _activities_query().order_by(*newest_first(activities)).limit(limit)
    ).mappings()
    evts = conn.execute(_events_query().order_by(*newest_first(events)).limit(limit)).mappings()
    return _merge(acts, evts, limit)
