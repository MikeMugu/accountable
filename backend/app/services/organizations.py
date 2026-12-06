"""Organizations: list, detail, create, update, delete (R-DEL-2)."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, delete, func, select

from .. import schemas
from ..stages import OPEN_STAGES
from ..tables import contacts, deals, organizations
from . import contacts as contacts_service
from . import deals as deals_service
from .common import count, get_row, get_row_with_who, insert_row, update_row


def list_all(conn: Connection) -> list[dict[str, Any]]:
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    open_deals = (deals.c.organization_id == organizations.c.id) & deals.c.stage.in_(OPEN_STAGES)
    open_deal_count = select(func.count()).where(open_deals).scalar_subquery()
    open_value = (
        select(func.coalesce(func.sum(deals.c.value), 0)).where(open_deals).scalar_subquery()
    )
    query = select(
        organizations,
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
        open_value.label("open_value"),
    ).order_by(func.lower(organizations.c.name), organizations.c.id)
    return [dict(r) for r in conn.execute(query).mappings()]


def get(conn: Connection, org_id: int, today: date) -> dict[str, Any]:
    data = get_row_with_who(conn, organizations, org_id, "Organization")
    data["contacts"] = contacts_service.list_all(conn, organization_id=org_id)
    data["deals"] = deals_service.list_rows(conn, today, deals.c.organization_id == org_id)
    return data


def create(
    conn: Connection, data: schemas.OrganizationCreate, today: date, user_id: str
) -> dict[str, Any]:
    org_id = insert_row(conn, organizations, data.model_dump(), user_id)
    return get(conn, org_id, today)


def update_organization(
    conn: Connection, org_id: int, data: schemas.OrganizationUpdate, today: date, user_id: str
) -> dict[str, Any]:
    get_row(conn, organizations, org_id, "Organization")
    changes = data.model_dump(exclude_unset=True)
    if changes:
        update_row(conn, organizations, org_id, changes, user_id)
    return get(conn, org_id, today)


def delete_preview(conn: Connection, org_id: int) -> dict[str, int]:
    get_row(conn, organizations, org_id, "Organization")
    return {
        "contacts": count(conn, contacts, contacts.c.organization_id == org_id),
        "deals": count(conn, deals, deals.c.organization_id == org_id),
    }


def delete_organization(conn: Connection, org_id: int) -> None:
    get_row(conn, organizations, org_id, "Organization")
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
