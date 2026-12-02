from fastapi import APIRouter, Response

from .. import schemas
from ..deps import Conn
from ..services import activities as service

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", response_model=schemas.Activity, status_code=201)
def create_activity(body: schemas.ActivityCreate, conn: Conn):
    return service.create(conn, body)


@router.get("/{activity_id}", response_model=schemas.Activity)
def get_activity(activity_id: int, conn: Conn):
    return service.get(conn, activity_id)


@router.patch("/{activity_id}", response_model=schemas.Activity)
def update_activity(activity_id: int, body: schemas.ActivityUpdate, conn: Conn):
    return service.update_activity(conn, activity_id, body)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn):
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
