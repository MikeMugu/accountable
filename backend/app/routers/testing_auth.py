"""A stand-in for Supabase Auth, mounted only in test mode (users.md, Test sign-in).

It answers the few endpoints `@supabase/auth-js` calls for password sign-in, token renewal,
the user and sign-out, in that version's shapes. It signs in the two test users with any
password, so the tests and ui-check never touch Supabase or anyone's real password.
"""

import secrets
import time
from typing import Any

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from ..auth import AUDIENCE, TOKEN_LIFETIME_SECONDS, NotSignedIn, Person
from ..services.users import TEST_USERS
from .me import TEST_AUTH_PATH

router = APIRouter(prefix=f"{TEST_AUTH_PATH}/auth/v1", tags=["testing"])


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error_code": code, "msg": message, "error_description": message},
    )


def _user(person: Person) -> dict[str, Any]:
    return {
        "id": person.id,
        "aud": AUDIENCE,
        "role": AUDIENCE,
        "email": person.email,
        "user_metadata": {"full_name": person.name},
        "app_metadata": {"provider": "email", "providers": ["email"]},
        "created_at": "2026-01-01T00:00:00Z",
    }


def _session(request: Request, person: Person) -> dict[str, Any]:
    refresh_token = secrets.token_urlsafe(24)
    request.app.state.test_refresh_tokens[refresh_token] = person
    return {
        "access_token": request.app.state.test_keys.access_token(person),
        "token_type": "bearer",
        "expires_in": TOKEN_LIFETIME_SECONDS,
        "expires_at": int(time.time()) + TOKEN_LIFETIME_SECONDS,
        "refresh_token": refresh_token,
        "user": _user(person),
    }


def _by_email(email: Any) -> Person | None:
    wanted = str(email or "").strip().lower()
    return next((p for p in TEST_USERS if p.email == wanted), None)


@router.post("/token")
async def token(request: Request, grant_type: str) -> Response:
    body = await request.json()
    if grant_type == "password":
        person = _by_email(body.get("email"))
        if person is None or not body.get("password"):
            return _error(400, "invalid_credentials", "Invalid login credentials")
        return JSONResponse(_session(request, person))
    if grant_type == "refresh_token":
        person = request.app.state.test_refresh_tokens.pop(body.get("refresh_token"), None)
        if person is None:
            return _error(400, "refresh_token_not_found", "Invalid Refresh Token")
        return JSONResponse(_session(request, person))
    return _error(400, "validation_failed", "Unsupported grant type")


@router.get("/user")
def user(request: Request) -> Response:
    _, _, token = request.headers.get("authorization", "").partition(" ")
    try:
        person = request.app.state.token_checker.check(token)
    except NotSignedIn:
        return _error(401, "bad_jwt", "Invalid token")
    return JSONResponse(_user(person))


@router.post("/logout", status_code=204)
def logout() -> Response:
    return Response(status_code=204)
