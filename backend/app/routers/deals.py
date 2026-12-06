from fastapi import APIRouter, Response

from .. import schemas
from ..deps import Conn, Today, User
from ..services import deals as service
from ..services import pipeline, timeline

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("", response_model=list[schemas.DealRow])
def list_deals(conn: Conn, today: Today):
    return service.list_all(conn, today)


@router.post("", response_model=schemas.DealDetail, status_code=201)
def create_deal(body: schemas.DealCreate, conn: Conn, today: Today, user: User):
    return service.create(conn, body, today, user.id)


@router.get("/{deal_id}", response_model=schemas.DealDetail)
def get_deal(deal_id: int, conn: Conn, today: Today):
    return service.get(conn, deal_id, today)


@router.patch("/{deal_id}", response_model=schemas.DealDetail)
def update_deal(deal_id: int, body: schemas.DealUpdate, conn: Conn, today: Today, user: User):
    return service.update_deal(conn, deal_id, body, today, user.id)


@router.post("/{deal_id}/move", response_model=schemas.Pipeline)
def move_deal(deal_id: int, body: schemas.DealMove, conn: Conn, today: Today, user: User):
    service.move(conn, deal_id, body.stage, body.position, today, user.id)
    return pipeline.get_pipeline(conn, today)


@router.get("/{deal_id}/delete-preview", response_model=schemas.DeletePreview)
def deal_delete_preview(deal_id: int, conn: Conn):
    return service.delete_preview(conn, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[schemas.TimelineEntry])
def deal_timeline(deal_id: int, conn: Conn):
    return timeline.for_deal(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn):
    service.delete_deal(conn, deal_id)
    return Response(status_code=204)
