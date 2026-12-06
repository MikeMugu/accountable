"""Every API route needs a valid sign-in, apart from the exceptions in R-AUTH-4."""

import re
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.routing import APIRoute
from jwt.algorithms import ECAlgorithm

from backend.app.auth import AUDIENCE, NotSignedIn, Person, SupabaseKeys, TestKeys, TokenChecker
from backend.app.services.users import SECOND_USER, TEST_USER

from .signin import TOKEN_PATH, sign_in

OPEN_PATHS = {"/api/health", "/api/auth/config"}


def _api_routes(routes) -> list[APIRoute]:
    """Every APIRoute, including those inside included routers (FastAPI wraps them)."""
    found = []
    for route in routes:
        if isinstance(route, APIRoute):
            found.append(route)
        elif (included := getattr(route, "original_router", None)) is not None:
            found += _api_routes(included.routes)
    return found


def _signed_in_routes(app) -> list[tuple[str, str]]:
    """Every method and path, found by walking the app, so a new route can't be missed."""
    found = []
    for route in _api_routes(app.routes):
        if route.path in OPEN_PATHS or route.path.startswith("/api/test/"):
            continue
        path = re.sub(r"\{[^}]+\}", "1", route.path)
        found += [(method, path) for method in sorted(route.methods or ())]
    return found


def _claims(keys: TestKeys, **changes) -> dict:
    now = int(time.time())
    claims = {
        "sub": TEST_USER.id,
        "email": TEST_USER.email,
        "aud": AUDIENCE,
        "iss": keys.issuer,
        "iat": now,
        "exp": now + 600,
    }
    return {**claims, **changes}


def test_r_auth_4_the_walk_finds_the_record_routes(anon_app):
    routes = _signed_in_routes(anon_app)
    assert ("GET", "/api/deals") in routes
    assert ("POST", "/api/deals/1/move") in routes
    assert ("GET", "/api/me") in routes
    assert len(routes) > 25
    # The walk agrees with the API's own description of itself.
    documented = {
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, item in anon_app.openapi()["paths"].items()
        if path not in OPEN_PATHS and not path.startswith("/api/test/")
        for method in item
    }
    assert set(routes) == documented


def test_r_auth_4_every_route_refuses_a_bad_token(anon_app, anon_client):
    keys = anon_app.state.test_keys
    bad_headers = {
        "no token": {},
        "not bearer": {"Authorization": "Basic abc"},
        "malformed": {"Authorization": "Bearer not-a-token"},
        "wrong key": {"Authorization": f"Bearer {TestKeys().sign(_claims(keys))}"},
        "expired": {
            "Authorization": f"Bearer {keys.sign(_claims(keys, exp=int(time.time()) - 5))}"
        },
        "wrong audience": {"Authorization": f"Bearer {keys.sign(_claims(keys, aud='anon'))}"},
    }
    for method, path in _signed_in_routes(anon_app):
        for name, headers in bad_headers.items():
            response = anon_client.request(method, path, headers=headers, json={})
            assert response.status_code == 401, (method, path, name, response.text)
            assert response.json() == {"detail": "Not signed in"}


def test_r_auth_4_the_exceptions_answer_without_a_token(anon_client):
    assert anon_client.get("/api/health").status_code == 200
    config = anon_client.get("/api/auth/config").json()
    assert config == {
        "supabase_url": "/api/test/supabase",
        "publishable_key": "test-publishable-key",
    }
    assert anon_client.post("/api/test/reset").status_code == 200


def test_r_auth_4_a_valid_token_is_accepted(anon_client):
    response = anon_client.get("/api/me", headers=sign_in(anon_client))
    assert response.status_code == 200
    assert response.json() == {"id": TEST_USER.id, "name": "Test User", "email": TEST_USER.email}


def test_r_auth_4_the_person_comes_from_the_token_never_the_body(client):
    response = client.post("/api/organizations", json={"name": "Acme", "created_by": "someone"})
    assert response.status_code == 422
    assert client.get("/api/organizations").json() == []


def test_stand_in_signs_in_the_two_test_users_with_any_password(anon_client):
    for person in (TEST_USER, SECOND_USER):
        me = anon_client.get("/api/me", headers=sign_in(anon_client, person.email or "")).json()
        assert me["name"] == person.name


def test_stand_in_refuses_anyone_else(anon_client):
    response = anon_client.post(
        TOKEN_PATH,
        params={"grant_type": "password"},
        json={"email": "nobody@example.com", "password": "x"},
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "invalid_credentials"


def test_stand_in_renews_a_session_once_per_refresh_token(anon_client):
    session = anon_client.post(
        TOKEN_PATH,
        params={"grant_type": "password"},
        json={"email": TEST_USER.email, "password": "x"},
    ).json()
    body = {"refresh_token": session["refresh_token"]}
    renewed = anon_client.post(TOKEN_PATH, params={"grant_type": "refresh_token"}, json=body)
    assert renewed.status_code == 200
    assert renewed.json()["user"]["email"] == TEST_USER.email
    again = anon_client.post(TOKEN_PATH, params={"grant_type": "refresh_token"}, json=body)
    assert again.status_code == 400


def test_stand_in_user_and_sign_out(anon_client):
    headers = sign_in(anon_client)
    user = anon_client.get("/api/test/supabase/auth/v1/user", headers=headers)
    assert user.json()["user_metadata"] == {"full_name": "Test User"}
    bad = anon_client.get("/api/test/supabase/auth/v1/user", headers={"Authorization": "Bearer x"})
    assert bad.status_code == 401
    assert anon_client.post("/api/test/supabase/auth/v1/logout", headers=headers).status_code == 204


# Supabase's key source, with a local JWKS standing in for the network.

SUPABASE_URL = "https://project.supabase.co"


@pytest.fixture
def supabase():
    private_key = ec.generate_private_key(ec.SECP256R1())
    jwk = ECAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    keys = SupabaseKeys(SUPABASE_URL)
    keys.client.fetch_data = lambda: {"keys": [{**jwk, "kid": "key-1", "alg": "ES256"}]}
    return private_key, TokenChecker(keys)


def _supabase_token(private_key, **changes) -> str:
    now = int(time.time())
    claims = {
        "sub": "person-1",
        "email": "priya.shah@example.com",
        "aud": AUDIENCE,
        "iss": f"{SUPABASE_URL}/auth/v1",
        "exp": now + 600,
        "user_metadata": {"full_name": "Priya Shah"},
        **changes,
    }
    return jwt.encode(claims, private_key, algorithm="ES256", headers={"kid": "key-1"})


def test_r_auth_4_supabase_tokens_are_checked_against_its_public_keys(supabase):
    private_key, checker = supabase
    assert checker.check(_supabase_token(private_key)) == Person(
        id="person-1", email="priya.shah@example.com", name="Priya Shah"
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"iss": "https://other.supabase.co/auth/v1"},
        {"exp": 1},
        {"aud": "anon"},
    ],
    ids=["other project", "expired", "not a user"],
)
def test_r_auth_4_supabase_tokens_with_bad_claims_are_refused(supabase, changes):
    private_key, checker = supabase
    with pytest.raises(NotSignedIn):
        checker.check(_supabase_token(private_key, **changes))


def test_r_auth_4_a_token_signed_by_another_key_is_refused(supabase):
    _, checker = supabase
    with pytest.raises(NotSignedIn):
        checker.check(_supabase_token(ec.generate_private_key(ec.SECP256R1())))


def test_r_auth_4_unreachable_keys_mean_not_signed_in():
    keys = SupabaseKeys(SUPABASE_URL)

    def unreachable():
        raise jwt.PyJWKClientConnectionError("no network")

    keys.client.fetch_data = unreachable
    token = jwt.encode({"sub": "x"}, "secret-long-enough-for-hs256-keys!", headers={"kid": "k"})
    with pytest.raises(NotSignedIn):
        TokenChecker(keys).check(token)
