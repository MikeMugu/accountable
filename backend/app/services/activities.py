"""Activities: create, update, delete (R-ACT-1, R-ACT-4, R-ACT-5, R-DEL-5)."""

from typing import Any

from sqlalchemy import Connection, delete

from .. import schemas
from ..tables import activities, contacts, deals
from .common import ensure_exists, get_row, get_row_with_who, insert_row, update_row
from .errors import Invalid


def _iso_time(value: Any) -> str:
    return value.strftime("%Y-%m-%dT%H:%M:%SZ")


def _serialize(values: dict[str, Any]) -> dict[str, Any]:
    if values.get("occurred_at") is not None:
        values["occurred_at"] = _iso_time(values["occurred_at"])
    if "follow_up_date" in values:
        values["follow_up_date"] = (
            values["follow_up_date"].isoformat() if values["follow_up_date"] else None
        )
    if "done" in values:
        values["done"] = int(bool(values["done"]))
    return values


def _check_links(conn: Connection, values: dict[str, Any]) -> None:
    ensure_exists(
        conn, contacts, values.get("contact_id"), "contact_id", "Choose an existing contact"
    )
    ensure_exists(conn, deals, values.get("deal_id"), "deal_id", "Choose an existing deal")


def get(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = get_row_with_who(conn, activities, activity_id, "Activity")
    row["done"] = bool(row["done"])
    return row


def create(conn: Connection, data: schemas.ActivityCreate, user_id: str) -> dict[str, Any]:
    values = _serialize(data.model_dump())
    _check_links(conn, values)
    activity_id = insert_row(conn, activities, values, user_id)
    return get(conn, activity_id)


def update_activity(
    conn: Connection, activity_id: int, data: schemas.ActivityUpdate, user_id: str
) -> dict[str, Any]:
    before = get_row(conn, activities, activity_id, "Activity")
    changes = _serialize(data.model_dump(exclude_unset=True))
    _check_links(conn, changes)
    contact_id = changes.get("contact_id", before["contact_id"])
    deal_id = changes.get("deal_id", before["deal_id"])
    if contact_id is None and deal_id is None:
        raise Invalid("contact_id", "Choose a contact or a deal, or both")
    if changes:  # marking a follow-up done is a change too (R-WHO-4)
        update_row(conn, activities, activity_id, changes, user_id)
    return get(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    get_row(conn, activities, activity_id, "Activity")
    conn.execute(delete(activities).where(activities.c.id == activity_id))
