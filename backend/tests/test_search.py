"""The top bar's search (R-SRCH-1 to R-SRCH-3)."""

from . import factories as f


def search(client, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def names(results: dict, kind: str) -> list[str]:
    return [r["name"] for r in results[kind]]


def test_r_srch_2_part_of_a_name_in_any_case_finds_each_type(client):
    org = f.org(client, name="Acme Corp", industry="Manufacturing")
    f.contact(client, name="Ivy Acmeworth", organization_id=org["id"])
    f.deal(client, name="Big ACME renewal", organization_id=org["id"], stage="proposal")
    f.org(client, name="Bluefin")

    results = search(client, "aCm")
    assert results == {
        "organizations": [{"id": org["id"], "name": "Acme Corp", "industry": "Manufacturing"}],
        "contacts": [
            {
                "id": results["contacts"][0]["id"],
                "name": "Ivy Acmeworth",
                "organization_name": "Acme Corp",
            }
        ],
        "deals": [
            {
                "id": results["deals"][0]["id"],
                "name": "Big ACME renewal",
                "organization_name": "Acme Corp",
                "stage": "proposal",
            }
        ],
    }


def test_r_srch_3_names_that_start_with_the_query_come_first_then_alphabetical(client):
    for name in ["The Zen Shop", "zebra Labs", "Amazing Zest", "Zed Co", "Mazda Dealers"]:
        f.org(client, name=name)
    assert names(search(client, "ze"), "organizations") == [
        "zebra Labs",
        "Zed Co",
        "Amazing Zest",
        "The Zen Shop",
    ]


def test_r_srch_1_at_most_five_of_each_type(client):
    for i in range(7):
        f.contact(client, name=f"Sam {i}")
    assert names(search(client, "sam"), "contacts") == [f"Sam {i}" for i in range(5)]


def test_r_srch_2_percent_underscore_and_backslash_match_themselves(client):
    for name in ["100% Fruit", "1000 Fruits", "snake_case Ltd", "snakes Ltd", "Back\\slash"]:
        f.org(client, name=name)
    assert names(search(client, "100%"), "organizations") == ["100% Fruit"]
    assert names(search(client, "e_c"), "organizations") == ["snake_case Ltd"]
    assert names(search(client, "k\\s"), "organizations") == ["Back\\slash"]


def test_r_srch_2_spaces_at_the_ends_are_ignored(client):
    f.org(client, name="Acme Corp")
    assert names(search(client, "  acme  "), "organizations") == ["Acme Corp"]


def test_an_empty_query_returns_three_empty_lists(client):
    f.org(client, name="Acme Corp")
    empty = {"organizations": [], "contacts": [], "deals": []}
    assert search(client, "") == empty
    assert search(client, "   ") == empty
    assert client.get("/api/search").json() == empty


def test_a_query_longer_than_100_characters_is_refused(client):
    assert client.get("/api/search", params={"q": "a" * 100}).status_code == 200
    assert client.get("/api/search", params={"q": "a" * 101}).status_code == 422


def test_nothing_found(client):
    f.org(client, name="Acme Corp")
    assert search(client, "zzz") == {"organizations": [], "contacts": [], "deals": []}


def test_r_auth_4_signed_out_gets_401(anon_client):
    assert anon_client.get("/api/search", params={"q": "a"}).status_code == 401
