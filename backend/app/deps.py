"""FastAPI dependencies: the request's connection, today's date and the signed-in person."""

from collections.abc import Iterator
from datetime import date
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, Engine
from sqlalchemy.exc import IntegrityError

from .auth import NotSignedIn, Person
from .services import users


def get_conn(request: Request) -> Iterator[Connection]:
    """One connection and transaction per request, committed before the response is sent."""
    with request.app.state.engine.begin() as conn:
        yield conn


def get_today() -> date:
    """The server's local date. Tests override this to pin the date."""
    return date.today()


def _bearer_token(request: Request) -> str:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise NotSignedIn
    return token.strip()


def _remember(engine: Engine, known: dict[str, Person], person: Person) -> None:
    """Keep the users table in step with the token, writing only when something changed.

    Its own transaction, so a request that fails later can't undo it, and `known` stays true.
    """
    if known.get(person.id) == person:
        return
    try:
        with engine.begin() as conn:
            users.upsert(conn, person)
    except IntegrityError:  # another request added the same person first
        with engine.begin() as conn:
            users.upsert(conn, person)
    known[person.id] = person


def get_user(request: Request) -> Person:
    """The signed-in person, from the token alone (R-AUTH-4)."""
    state = request.app.state
    try:
        person = state.token_checker.check(_bearer_token(request))
    except NotSignedIn:
        raise HTTPException(
            status_code=401, detail="Not signed in", headers={"WWW-Authenticate": "Bearer"}
        ) from None
    _remember(state.engine, state.known_people, person)
    return person


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Today = Annotated[date, Depends(get_today)]
User = Annotated[Person, Depends(get_user)]
