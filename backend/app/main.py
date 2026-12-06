"""The FastAPI app: routers, sign-in, error shapes, CORS, migrations and seeding at startup.

Run it with uvicorn's `--factory` (`backend.app.main:create_app`), so importing this module
never reads the settings.
"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, Request, Response
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .auth import SupabaseKeys, TestKeys, TokenChecker
from .config import MissingSetting, Settings, load_settings
from .db import has_data, make_engine, migrate
from .deps import get_user
from .routers import (
    activities,
    contacts,
    dashboard,
    deals,
    me,
    organizations,
    pipeline,
    search,
)
from .services.errors import Invalid, NotFound

FIELD_PREFIX = "__field__"


def _message(err: dict[str, Any]) -> str:
    kind = err.get("type", "")
    ctx = err.get("ctx") or {}
    msg = err.get("msg", "Invalid value").removeprefix("Value error, ")
    if kind in ("missing", "string_too_short"):
        return "This field is required"
    if kind in ("int_parsing", "int_type", "int_from_float"):
        return "Enter a whole number"
    if kind == "greater_than_equal":
        return f"Must be {ctx.get('ge')} or more"
    if kind == "less_than_equal":
        return f"Must be {ctx.get('le')} or less"
    if kind in ("literal_error", "enum"):
        return f"Choose one of: {ctx.get('expected', '')}"
    if kind.startswith("datetime"):
        return "Enter a valid date and time"
    if kind.startswith("date"):
        return "Enter a valid date"
    if kind == "extra_forbidden":
        return "This field isn't recognised"
    return msg


def _field(err: dict[str, Any]) -> tuple[str, str]:
    message = _message(err)
    if message.startswith(FIELD_PREFIX):
        field, _, text = message.removeprefix(FIELD_PREFIX).partition(":")
        return field, text
    names = [str(part) for part in err.get("loc", ()) if part not in ("body", "query", "path")]
    return (names[-1] if names else "body"), message


def _errors(items: list[tuple[str, str]]) -> JSONResponse:
    return JSONResponse(
        status_code=422, content={"detail": [{"field": f, "message": m} for f, m in items]}
    )


def _token_checker(settings: Settings, app: FastAPI) -> TokenChecker:
    if settings.test_mode:
        app.state.test_keys = TestKeys()
        app.state.test_refresh_tokens = {}
        return TokenChecker(app.state.test_keys)
    if not settings.supabase_url:
        raise MissingSetting("SUPABASE_URL")
    return TokenChecker(SupabaseKeys(settings.supabase_url))


def _serve_frontend(app: FastAPI, dist: Path) -> None:
    """The built frontend, with index.html for any other address outside /api (R-DEPLOY-5).

    It answers only what no route matched, so /api keeps its JSON 404s.
    """
    index = dist / "index.html"
    if not index.is_file():
        return
    root = dist.resolve()

    @app.exception_handler(StarletteHTTPException)
    async def _frontend(request: Request, exc: StarletteHTTPException) -> Response:
        path = request.url.path
        is_api = path == "/api" or path.startswith("/api/")
        if exc.status_code != 404 or request.method not in ("GET", "HEAD") or is_api:
            return await http_exception_handler(request, exc)
        file = (root / path.lstrip("/")).resolve()
        if file.is_file() and file.is_relative_to(root):
            return FileResponse(file)
        return FileResponse(index)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
        migrate(engine)  # R-RUN-3
        if not has_data(engine):  # a new database starts with the sample data
            from .seed import reset_and_seed

            reset_and_seed(engine, date.today())
        yield
        engine.dispose()

    app = FastAPI(title="Accountable API", version="0.1.0", lifespan=lifespan)
    app.state.engine = engine
    app.state.settings = settings
    app.state.known_people = {}
    app.state.token_checker = _token_checker(settings, app)

    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        return _errors([_field(e) for e in exc.errors()])

    @app.exception_handler(Invalid)
    async def _invalid(_request: Request, exc: Invalid) -> JSONResponse:
        return _errors([(exc.field, exc.message)])

    @app.exception_handler(NotFound)
    async def _not_found(_request: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Every route but health, the sign-in settings and the test routes needs a sign-in (R-AUTH-4).
    signed_in = [Depends(get_user)]
    for module in (organizations, contacts, deals, activities, pipeline, dashboard, search, me):
        app.include_router(module.router, dependencies=signed_in)
    app.include_router(me.public_router)
    if settings.test_mode:
        from .routers import testing_auth, testing_reset

        app.include_router(testing_reset.router)
        app.include_router(testing_auth.router)
    _serve_frontend(app, settings.static_dir)
    return app
