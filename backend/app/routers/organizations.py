from fastapi import APIRouter, Response

from .. import schemas
from ..deps import Conn, Today, User
from ..services import organizations as service

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=list[schemas.OrganizationRow])
def list_organizations(conn: Conn):
    return service.list_all(conn)


@router.post("", response_model=schemas.OrganizationDetail, status_code=201)
def create_organization(body: schemas.OrganizationCreate, conn: Conn, today: Today, user: User):
    return service.create(conn, body, today, user.id)


@router.get("/{org_id}", response_model=schemas.OrganizationDetail)
def get_organization(org_id: int, conn: Conn, today: Today):
    return service.get(conn, org_id, today)


@router.patch("/{org_id}", response_model=schemas.OrganizationDetail)
def update_organization(
    org_id: int, body: schemas.OrganizationUpdate, conn: Conn, today: Today, user: User
):
    return service.update_organization(conn, org_id, body, today, user.id)


@router.get("/{org_id}/delete-preview", response_model=schemas.DeletePreview)
def organization_delete_preview(org_id: int, conn: Conn):
    return service.delete_preview(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Conn):
    service.delete_organization(conn, org_id)
    return Response(status_code=204)
