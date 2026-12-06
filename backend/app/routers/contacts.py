from fastapi import APIRouter, Response

from .. import schemas
from ..deps import Conn, Today, User
from ..services import contacts as service
from ..services import timeline

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[schemas.ContactRow])
def list_contacts(conn: Conn, status: schemas.ContactStatus | None = None):
    return service.list_all(conn, status=status)


@router.post("", response_model=schemas.ContactDetail, status_code=201)
def create_contact(body: schemas.ContactCreate, conn: Conn, today: Today, user: User):
    return service.create(conn, body, today, user.id)


@router.get("/{contact_id}", response_model=schemas.ContactDetail)
def get_contact(contact_id: int, conn: Conn, today: Today):
    return service.get(conn, contact_id, today)


@router.patch("/{contact_id}", response_model=schemas.ContactDetail)
def update_contact(
    contact_id: int, body: schemas.ContactUpdate, conn: Conn, today: Today, user: User
):
    return service.update_contact(conn, contact_id, body, today, user.id)


@router.get("/{contact_id}/delete-preview", response_model=schemas.DeletePreview)
def contact_delete_preview(contact_id: int, conn: Conn):
    return service.delete_preview(conn, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[schemas.TimelineEntry])
def contact_timeline(contact_id: int, conn: Conn):
    return timeline.for_contact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn):
    service.delete_contact(conn, contact_id)
    return Response(status_code=204)
