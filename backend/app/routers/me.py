from fastapi import APIRouter, Request

from .. import schemas
from ..deps import User

router = APIRouter(prefix="/api", tags=["me"])
# Answers without a sign-in: the browser needs it to sign in (R-AUTH-4).
public_router = APIRouter(prefix="/api", tags=["me"])

TEST_AUTH_PATH = "/api/test/supabase"
TEST_PUBLISHABLE_KEY = "test-publishable-key"


@router.get("/me", response_model=schemas.Me)
def get_me(user: User):
    return {"id": user.id, "name": user.name, "email": user.email}


@public_router.get("/auth/config", response_model=schemas.AuthConfig)
def get_auth_config(request: Request):
    """Supabase's address and publishable key, or the stand-in's in test mode."""
    settings = request.app.state.settings
    if settings.test_mode:
        return {"supabase_url": TEST_AUTH_PATH, "publishable_key": TEST_PUBLISHABLE_KEY}
    return {
        "supabase_url": settings.supabase_url,
        "publishable_key": settings.supabase_publishable_key,
    }
