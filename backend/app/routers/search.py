from typing import Annotated

from fastapi import APIRouter, Query

from .. import schemas
from ..deps import Conn
from ..services import search as service

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("", response_model=schemas.SearchResults)
def search(conn: Conn, q: Annotated[str, Query(max_length=100)] = ""):
    return service.search(conn, q)
