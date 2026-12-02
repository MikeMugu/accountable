from fastapi import APIRouter

from .. import schemas
from ..deps import Conn, Today
from ..services import pipeline as service

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.get("", response_model=schemas.Pipeline)
def get_pipeline(conn: Conn, today: Today):
    return service.get_pipeline(conn, today)
