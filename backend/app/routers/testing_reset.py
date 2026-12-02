"""POST /api/test/reset, mounted only in test mode, for the end-to-end tests."""

from fastapi import APIRouter, Request

from ..deps import Today
from ..seed import reset_and_seed

router = APIRouter(prefix="/api/test", tags=["testing"])


@router.post("/reset")
def reset(request: Request, today: Today) -> dict[str, bool]:
    reset_and_seed(request.app.state.engine, today)
    return {"ok": True}
