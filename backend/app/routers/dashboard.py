from fastapi import APIRouter

from .. import schemas
from ..deps import Conn, Today
from ..services import dashboard as service

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("", response_model=schemas.Dashboard)
def get_dashboard(conn: Conn, today: Today):
    return service.build(conn, today)
