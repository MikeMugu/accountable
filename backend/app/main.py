"""The FastAPI app: routers, error shapes, CORS and seeding a new database on startup."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import date
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, load_settings
from .db import has_schema, make_engine
from .routers import activities, contacts, dashboard, deals, organizations, pipeline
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


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    settings.db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
        if not has_schema(engine):  # R-RUN-3: a new database starts with the sample data
            from .seed import reset_and_seed

            reset_and_seed(engine, date.today())
        yield
        engine.dispose()

    app = FastAPI(title="Accountable API", version="0.1.0", lifespan=lifespan)
    app.state.engine = engine
    app.state.settings = settings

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

    for module in (organizations, contacts, deals, activities, pipeline, dashboard):
        app.include_router(module.router)
    if settings.test_mode:
        from .routers import testing_reset

        app.include_router(testing_reset.router)
    return app


app = create_app()
