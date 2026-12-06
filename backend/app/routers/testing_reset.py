"""POST /api/test/reset, mounted only in test mode, for the end-to-end tests."""

from fastapi import APIRouter, Request

from ..deps import Today
from ..seed import reset_and_seed
from ..services import users

router = APIRouter(prefix="/api/test", tags=["testing"])


@router.post("/reset")
def reset(request: Request, today: Today) -> dict[str, bool]:
    engine = request.app.state.engine
    reset_and_seed(engine, today)
    with engine.begin() as conn:  # the two people the stand-in signs in
        for person in users.TEST_USERS:
            users.upsert(conn, person)
    request.app.state.known_people.clear()
    return {"ok": True}
