"""Contacts: list, detail, create, update, delete (R-DEL-3)."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, delete, func, select

from .. import schemas
from ..tables import activities, contacts, deals, organizations
from . import deals as deals_service
from .common import count, ensure_exists, get_row, get_row_with_who, insert_row, ref, update_row


def list_all(
    conn: Connection, status: str | None = None, organization_id: int | None = None
) -> list[dict[str, Any]]:
    query = select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    if status:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    query = query.order_by(func.lower(contacts.c.name), contacts.c.id)
    return [dict(r) for r in conn.execute(query).mappings()]


def get(conn: Connection, contact_id: int, today: date) -> dict[str, Any]:
    data = get_row_with_who(conn, contacts, contact_id, "Contact")
    data["organization"] = ref(conn, organizations, data["organization_id"])
    data["deals"] = deals_service.list_rows(conn, today, deals.c.contact_id == contact_id)
    return data


def _check_links(conn: Connection, values: dict[str, Any]) -> None:
    ensure_exists(
        conn,
        organizations,
        values.get("organization_id"),
        "organization_id",
        "Choose an existing organization",
    )


def create(
    conn: Connection, data: schemas.ContactCreate, today: date, user_id: str
) -> dict[str, Any]:
    values = data.model_dump()
    _check_links(conn, values)
    contact_id = insert_row(conn, contacts, values, user_id)
    return get(conn, contact_id, today)


def update_contact(
    conn: Connection, contact_id: int, data: schemas.ContactUpdate, today: date, user_id: str
) -> dict[str, Any]:
    get_row(conn, contacts, contact_id, "Contact")
    changes = data.model_dump(exclude_unset=True)
    _check_links(conn, changes)
    if changes:
        update_row(conn, contacts, contact_id, changes, user_id)
    return get(conn, contact_id, today)


def delete_preview(conn: Connection, contact_id: int) -> dict[str, int]:
    get_row(conn, contacts, contact_id, "Contact")
    return {
        "deals": count(conn, deals, deals.c.contact_id == contact_id),
        "activities": count(conn, activities, activities.c.contact_id == contact_id),
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    get_row(conn, contacts, contact_id, "Contact")
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
