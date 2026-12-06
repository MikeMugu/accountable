"""Checking a sign-in token (R-AUTH-4): Supabase's signing keys, or the test key in test mode."""

import time
import uuid
from dataclasses import dataclass
from typing import Any, Protocol

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

AUDIENCE = "authenticated"
ALGORITHMS = ["ES256", "RS256"]
NAME_FIELDS = ("full_name", "name", "display_name")
TEST_ISSUER = "accountable-test-auth"
TOKEN_LIFETIME_SECONDS = 3600


class NotSignedIn(Exception):
    """A missing, malformed, wrongly signed or expired token."""


@dataclass(frozen=True)
class Person:
    id: str
    email: str | None
    name: str


class KeySource(Protocol):
    issuer: str

    def key_for(self, token: str) -> Any: ...


class SupabaseKeys:
    """The Supabase project's public signing keys, fetched once and cached."""

    def __init__(self, supabase_url: str) -> None:
        self.issuer = f"{supabase_url}/auth/v1"
        self.client = jwt.PyJWKClient(
            f"{self.issuer}/.well-known/jwks.json", cache_keys=True, lifespan=600, timeout=10
        )

    def key_for(self, token: str) -> Any:
        return self.client.get_signing_key_from_jwt(token).key


class TestKeys:
    """A key made when the backend starts, for the stand-in for Supabase Auth."""

    __test__ = False  # not a pytest test class
    issuer = TEST_ISSUER

    def __init__(self) -> None:
        self.private_key = ec.generate_private_key(ec.SECP256R1())

    def key_for(self, token: str) -> Any:
        return self.private_key.public_key()

    def sign(self, claims: dict[str, Any]) -> str:
        return jwt.encode(claims, self.private_key, algorithm="ES256")

    def access_token(self, person: Person, lifetime: int = TOKEN_LIFETIME_SECONDS) -> str:
        now = int(time.time())
        return self.sign(
            {
                "sub": person.id,
                "email": person.email,
                "aud": AUDIENCE,
                "role": AUDIENCE,
                "iss": self.issuer,
                "iat": now,
                "exp": now + lifetime,
                "session_id": str(uuid.uuid4()),
                "user_metadata": {"full_name": person.name},
            }
        )


def name_from(claims: dict[str, Any]) -> str:
    """The full name set in Supabase, or the email if there is none (R-USER-1)."""
    metadata = claims.get("user_metadata") or {}
    for field in NAME_FIELDS:
        value = metadata.get(field)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return claims.get("email") or claims["sub"]


class TokenChecker:
    def __init__(self, keys: KeySource) -> None:
        self.keys = keys

    def check(self, token: str) -> Person:
        try:
            claims = jwt.decode(
                token,
                self.keys.key_for(token),
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                issuer=self.keys.issuer,
                options={"require": ["exp", "sub", "aud", "iss"]},
            )
        except jwt.PyJWTError as error:  # PyJWKClientError, the key fetch failing, is one too
            raise NotSignedIn from error
        return Person(id=claims["sub"], email=claims.get("email"), name=name_from(claims))
