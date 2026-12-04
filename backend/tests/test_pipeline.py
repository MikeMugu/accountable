from . import factories as f


def board(client):
    return client.get("/api/pipeline").json()


def ids(pipeline, stage):
    return [d["id"] for d in f.column(pipeline, stage)["deals"]]


def positions(pipeline, stage):
    return [d["position"] for d in f.column(pipeline, stage)["deals"]]


def test_r_pipe_1_six_columns_in_order(client):
    assert [c["stage"] for c in board(client)["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]


def test_r_pipe_1_won_and_lost_show_last_90_days(client):
    f.deal(
        client, name="Recent win", stage="won", close_date="2026-09-01"
    )  # 90 days before 2026-11-30
    f.deal(client, name="Old win", stage="won", close_date="2026-08-31")
    f.deal(client, name="Old loss", stage="lost", close_date="2026-01-01")
    pipeline = board(client)
    assert [d["name"] for d in f.column(pipeline, "won")["deals"]] == ["Recent win"]
    assert f.column(pipeline, "lost")["deals"] == []
    assert pipeline["closed_window_days"] == 90
    assert len(client.get("/api/deals").json()) == 3


def test_new_deals_go_to_the_top_of_their_column(client):
    a = f.deal(client, name="a")
    b = f.deal(client, name="b")
    assert ids(board(client), "new") == [b["id"], a["id"]]


def test_r_pipe_4_move_within_a_column(client):
    a, b, c = (f.deal(client, name=n) for n in "abc")  # column order c, b, a
    pipeline = f.move(client, c["id"], "new", 2)
    assert ids(pipeline, "new") == [b["id"], a["id"], c["id"]]
    assert positions(pipeline, "new") == [0, 1, 2]
    f.move(client, c["id"], "new", 1)
    assert ids(board(client), "new") == [b["id"], c["id"], a["id"]]


def test_r_pipe_3_and_4_move_between_columns(client):
    a, b = f.deal(client, name="a"), f.deal(client, name="b")
    x, y = f.deal(client, name="x", stage="proposal"), f.deal(client, name="y", stage="proposal")
    pipeline = f.move(client, a["id"], "proposal", 1)
    assert ids(pipeline, "proposal") == [y["id"], a["id"], x["id"]]
    assert ids(pipeline, "new") == [b["id"]]
    assert positions(pipeline, "proposal") == [0, 1, 2] and positions(pipeline, "new") == [0]
    moved = client.get(f"/api/deals/{a['id']}").json()
    assert moved["stage"] == "proposal" and moved["probability"] == 25


def test_r_pipe_4_position_past_the_end_goes_last(client):
    a, b = f.deal(client, name="a"), f.deal(client, name="b", stage="qualified")
    pipeline = f.move(client, a["id"], "qualified", 99)
    assert ids(pipeline, "qualified") == [b["id"], a["id"]]
    assert positions(pipeline, "qualified") == [0, 1]


def test_r_pipe_4_drop_into_won_with_hidden_older_deals(client):
    old = f.deal(client, name="Old win", stage="won", close_date="2026-01-01")
    recent = f.deal(client, name="Recent win", stage="won", close_date="2026-11-01")
    deal = f.deal(client, name="New win")
    pipeline = f.move(client, deal["id"], "won", 1)
    assert ids(pipeline, "won") == [recent["id"], deal["id"]]
    assert positions(pipeline, "won") == [0, 1]
    assert client.get(f"/api/deals/{old['id']}").json()["position"] == 2


def test_move_rejects_bad_input(client):
    deal = f.deal(client)
    assert (
        client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": "done", "position": 0}
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": -1}
        ).status_code
        == 422
    )
    assert (
        client.post("/api/deals/999/move", json={"stage": "won", "position": 0}).status_code == 404
    )


def test_r_pipe_5_column_and_board_totals(client):
    f.deal(client, value=10000)  # new, 5%
    f.deal(client, value=20000, stage="negotiation", probability=50)
    f.deal(client, value=99999, stage="won", close_date="2026-11-01")
    f.deal(client, value=88888, stage="won", close_date="2026-01-01")  # hidden by the window
    pipeline = board(client)
    new = f.column(pipeline, "new")
    assert (new["count"], new["total_value"], new["expected_revenue"]) == (1, 10000, 500)
    won = f.column(pipeline, "won")
    assert (won["count"], won["total_value"], won["expected_revenue"]) == (1, 99999, 79999)
    assert pipeline["totals"] == {"open_value": 30000, "expected_revenue": 10500, "open_count": 2}


def test_editing_the_stage_in_the_form_puts_the_deal_at_the_top(client):
    a = f.deal(client, name="a", stage="proposal")
    b = f.deal(client, name="b")
    f.patch(client, f"/api/deals/{b['id']}", stage="proposal")
    pipeline = board(client)
    assert ids(pipeline, "proposal") == [b["id"], a["id"]]
    assert positions(pipeline, "proposal") == [0, 1]
    assert ids(pipeline, "new") == []
