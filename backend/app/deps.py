"""FastAPI dependencies: the request's connection and today's date."""

from collections.abc import Iterator
from datetime import date
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Connection


def get_conn(request: Request) -> Iterator[Connection]:
    """One connection and transaction per request, committed before the response is sent."""
    with request.app.state.engine.begin() as conn:
        yield conn


def get_today() -> date:
    """The server's local date. Tests override this to pin the date."""
    return date.today()


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Today = Annotated[date, Depends(get_today)]
