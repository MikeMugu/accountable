import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DealRow, Pipeline } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { useMoveDeal } from "./api";
import { applyMove } from "./board";
import { PipelinePage } from "./PipelinePage";

const deal = (
  id: number,
  stage: DealRow["stage"],
  value: number,
  probability: number,
  extra: Partial<DealRow> = {},
): DealRow => ({
  id,
  name: `Deal ${id}`,
  stage,
  value,
  probability,
  close_date: "2027-01-15",
  position: 0,
  furthest_stage: stage,
  organization_id: null,
  contact_id: null,
  created_at: "",
  updated_at: "",
  organization_name: "Acme",
  contact_name: "Ada Lovelace",
  is_late: false,
  ...extra,
});

function board(): Pipeline {
  const columns = [
    { stage: "new", label: "New", deals: [deal(1, "new", 10000, 5), deal(2, "new", 20000, 5)] },
    { stage: "qualified", label: "Qualified", deals: [] },
    { stage: "proposal", label: "Proposal", deals: [deal(3, "proposal", 40000, 25)] },
    { stage: "negotiation", label: "Negotiation", deals: [] },
    { stage: "won", label: "Won", deals: [] },
    { stage: "lost", label: "Lost", deals: [] },
  ] as const;
  const filled = columns.map((c) => ({
    ...c,
    deals: [...c.deals],
    is_open: !["won", "lost"].includes(c.stage),
    count: c.deals.length,
    total_value: c.deals.reduce((s, d) => s + d.value, 0),
    expected_revenue: Math.round(c.deals.reduce((s, d) => s + d.value * d.probability, 0) / 100),
  }));
  return {
    columns: filled,
    totals: { open_value: 70000, expected_revenue: 11500, open_count: 3 },
    closed_window_days: 90,
  };
}

/** Moves a card the way a drop does, through the real hook. */
function MoveButton({
  id,
  stage,
  position,
}: {
  id: number;
  stage: DealRow["stage"];
  position: number;
}) {
  const move = useMoveDeal();
  return (
    <button type="button" onClick={() => move({ id, stage, position })}>
      Drop
    </button>
  );
}

function column(stage: string) {
  return within(screen.getByTestId(`column-${stage}`));
}

describe("PipelinePage", () => {
  it("R-PIPE-6: a drop updates the column and board totals at once", async () => {
    let answer: (v: { body: Pipeline }) => void = () => {};
    mockApi({
      "GET /api/pipeline": board(),
      "POST /api/deals/2/move": () => new Promise((resolve) => (answer = resolve)),
    });
    renderWithApp(
      <>
        <PipelinePage />
        <MoveButton id={2} stage="negotiation" position={0} />
      </>,
    );
    await screen.findByTestId("column-new");
    expect(column("new").getByTestId("column-count")).toHaveTextContent("2");
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$11,500");

    await userEvent.click(screen.getByRole("button", { name: "Drop" }));
    // The server hasn't answered yet, and the figures have already moved.
    expect(column("new").getByTestId("column-count")).toHaveTextContent("1");
    expect(column("new").getByTestId("column-value")).toHaveTextContent("$10k");
    expect(column("negotiation").getByTestId("column-count")).toHaveTextContent("1");
    expect(column("negotiation").getByTestId("column-expected")).toHaveTextContent("exp $12k");
    expect(column("negotiation").getByText("60%")).toBeInTheDocument();
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$22,500");
    expect(screen.getByTestId("board-open-value")).toHaveTextContent("$70,000");

    answer({
      body: applyMove(board(), { id: 2, stage: "negotiation", position: 0 }, "2026-11-30"),
    });
  });

  it("R-PIPE-6: a refused move puts the card back and says so", async () => {
    mockApi({
      "GET /api/pipeline": board(),
      "POST /api/deals/1/move": () => ({ status: 500, body: { detail: "boom" } }),
    });
    renderWithApp(
      <>
        <PipelinePage />
        <MoveButton id={1} stage="won" position={0} />
      </>,
    );
    await screen.findByTestId("column-new");
    await userEvent.click(screen.getByRole("button", { name: "Drop" }));
    expect(
      await screen.findByText(/The deal couldn't be moved, so it's back where it was\./),
    ).toBeInTheDocument();
    expect(column("new").getByTestId("column-count")).toHaveTextContent("2");
    expect(column("won").getByTestId("column-count")).toHaveTextContent("0");
    expect(screen.getByTestId("board-open-value")).toHaveTextContent("$70,000");
  });

  it("R-PIPE-5: the board header counts open deals only", () => {
    const after = applyMove(board(), { id: 3, stage: "won", position: 0 }, "2026-11-30");
    expect(after.totals).toEqual({ open_value: 30000, expected_revenue: 1500, open_count: 2 });
    const won = after.columns.find((c) => c.stage === "won")!;
    expect([won.count, won.total_value, won.expected_revenue]).toEqual([1, 40000, 32000]);
    expect(won.deals[0]!.close_date).toBe("2026-11-30");
  });

  it("R-PIPE-4: a move within a column keeps the probability and renumbers", () => {
    const after = applyMove(board(), { id: 1, stage: "new", position: 5 }, "2026-11-30");
    const column = after.columns.find((c) => c.stage === "new")!;
    expect(column.deals.map((d) => [d.id, d.position, d.probability])).toEqual([
      [2, 0, 5],
      [1, 1, 5],
    ]);
  });

  it("R-PIPE-7: each column has an Add deal button for its stage", async () => {
    mockApi({
      "GET /api/pipeline": board(),
      "GET /api/organizations": [],
      "GET /api/contacts": [],
    });
    renderWithApp(<PipelinePage />);
    await userEvent.click(await screen.findByRole("button", { name: "Add deal to Proposal" }));
    expect(await screen.findByRole("combobox", { name: "Stage" })).toHaveValue("proposal");
    expect(screen.getByText("Adding a deal to Proposal")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Adding a deal to Proposal")).not.toBeInTheDocument();
  });
});

/**
 * jsdom has no layout, so give the board one: columns side by side, cards stacked in each.
 * The drag library reads these positions to decide where a card lands.
 */
function layOutBoard() {
  const COLUMN_WIDTH = 200;
  const CARD_HEIGHT = 80;
  const rect = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  const indexIn = (el: Element | null) =>
    el?.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
  const cardSlots = () => Array.from(document.querySelectorAll("[data-testid^='deal-card-']"));
  function rectOf(el: Element): DOMRect {
    const section = el.closest("section[data-testid^='column-']");
    const left = indexIn(section) * COLUMN_WIDTH;
    if (el.matches("[data-testid^='deal-card-']"))
      return rect(left, 100 + indexIn(el) * CARD_HEIGHT, 180, CARD_HEIGHT - 10);
    if (section && el.parentElement === section && el.tagName === "DIV")
      return rect(left, 100, 180, Math.max(1, el.children.length) * CARD_HEIGHT - 10);
    // The drag overlay shows the same card, so it starts where that card was picked up.
    const original = !section && cardSlots().find((s) => s.textContent === el.textContent);
    return original ? rectOf(original) : rect(0, 0, 0, 0);
  }
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return rectOf(this);
  });
}

function Where() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderBoard(routes: Record<string, unknown> = {}) {
  const api = mockApi({ "GET /api/pipeline": board(), ...routes });
  renderWithApp(
    <Routes>
      <Route path="/pipeline" element={<PipelinePage />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { route: "/pipeline" },
  );
  return api;
}

const card = (id: number) => screen.getByTestId(`deal-card-${id}`);
const cardIds = (stage: string) =>
  column(stage)
    .queryAllByRole("button", { name: /^Deal \d+, / })
    .map((el) => el.getAttribute("data-testid"));
const moves = (calls: { method: string; path: string; body: unknown }[]) =>
  calls.filter((c) => c.method === "POST").map((c) => [c.path, c.body]);

describe("PipelinePage with the keyboard (R-PIPE-9)", () => {
  beforeEach(layOutBoard);

  it("Space picks a card up, Right moves it to the next column and Space drops it", async () => {
    const { calls } = renderBoard({
      "POST /api/deals/1/move": applyMove(
        board(),
        { id: 1, stage: "qualified", position: 0 },
        "2026-11-30",
      ),
    });
    await screen.findByTestId("column-new");
    card(1).focus();
    await userEvent.keyboard("[Space]");
    await userEvent.keyboard("[ArrowRight]");
    expect(cardIds("qualified")).toEqual(["deal-card-1"]);
    await userEvent.keyboard("[Space]");

    await waitFor(() =>
      expect(moves(calls)).toEqual([["/api/deals/1/move", { stage: "qualified", position: 0 }]]),
    );
    expect(column("qualified").getByTestId("column-count")).toHaveTextContent("1");
    expect(column("new").getByTestId("column-count")).toHaveTextContent("1");
  });

  it("Right into a column with cards puts the card at about the same height", async () => {
    const { calls } = renderBoard({
      "POST /api/deals/1/move": applyMove(
        board(),
        { id: 1, stage: "proposal", position: 0 },
        "2026-11-30",
      ),
    });
    await screen.findByTestId("column-new");
    card(1).focus();
    await userEvent.keyboard("[Space][ArrowRight][ArrowRight]");
    expect(cardIds("qualified")).toEqual([]);
    expect(cardIds("proposal")).toEqual(["deal-card-1", "deal-card-3"]);
    await userEvent.keyboard("[Space]");
    await waitFor(() =>
      expect(moves(calls)).toEqual([["/api/deals/1/move", { stage: "proposal", position: 0 }]]),
    );
  });

  it("Down moves a card lower in its own column", async () => {
    const { calls } = renderBoard({
      "POST /api/deals/1/move": applyMove(
        board(),
        { id: 1, stage: "new", position: 1 },
        "2026-11-30",
      ),
    });
    await screen.findByTestId("column-new");
    card(1).focus();
    await userEvent.keyboard("[Space][ArrowDown][Space]");
    await waitFor(() =>
      expect(moves(calls)).toEqual([["/api/deals/1/move", { stage: "new", position: 1 }]]),
    );
    expect(cardIds("new")).toEqual(["deal-card-2", "deal-card-1"]);
  });

  it("Escape puts the card back without saving anything", async () => {
    const { calls } = renderBoard();
    await screen.findByTestId("column-new");
    card(2).focus();
    await userEvent.keyboard("[Space][ArrowRight]");
    expect(cardIds("qualified")).toEqual(["deal-card-2"]);
    await userEvent.keyboard("[Escape]");
    expect(cardIds("new")).toEqual(["deal-card-1", "deal-card-2"]);
    expect(cardIds("qualified")).toEqual([]);
    expect(moves(calls)).toEqual([]);
  });

  it("Left stops at the first column", async () => {
    const { calls } = renderBoard();
    await screen.findByTestId("column-new");
    card(1).focus();
    await userEvent.keyboard("[Space][ArrowLeft][Space]");
    expect(cardIds("new")).toEqual(["deal-card-1", "deal-card-2"]);
    expect(moves(calls)).toEqual([]);
  });

  it("a card dropped where it was picked up is not saved", async () => {
    const { calls } = renderBoard();
    await screen.findByTestId("column-proposal");
    card(3).focus();
    await userEvent.keyboard("[Space][Space]");
    expect(cardIds("proposal")).toEqual(["deal-card-3"]);
    expect(moves(calls)).toEqual([]);
  });

  it("Right stops at the last column", async () => {
    const lostDeal = deal(9, "lost", 5000, 0);
    const pipeline = board();
    const lost = pipeline.columns.find((c) => c.stage === "lost")!;
    Object.assign(lost, { deals: [lostDeal], count: 1, total_value: 5000 });
    const { calls } = mockApi({ "GET /api/pipeline": pipeline });
    renderWithApp(<PipelinePage />);
    await screen.findByTestId("column-lost");
    card(9).focus();
    await userEvent.keyboard("[Space][ArrowRight][Space]");
    expect(cardIds("lost")).toEqual(["deal-card-9"]);
    expect(moves(calls)).toEqual([]);
  });

  it("R-PIPE-8: Enter on a card opens the deal", async () => {
    renderBoard();
    await screen.findByTestId("column-new");
    card(2).focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("location")).toHaveTextContent("/deals/2");
  });
});

describe("PipelinePage cards", () => {
  it("shows a loading message until the board arrives", async () => {
    renderBoard();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(await screen.findByTestId("column-new")).toBeInTheDocument();
  });

  it("R-PIPE-8: clicking a card opens the deal", async () => {
    renderBoard();
    await userEvent.click(await screen.findByText("Deal 3"));
    expect(screen.getByTestId("location")).toHaveTextContent("/deals/3");
  });

  it("R-PIPE-6: a move to a deal that no longer exists says why", async () => {
    mockApi({ "GET /api/pipeline": board() });
    renderWithApp(
      <>
        <PipelinePage />
        <MoveButton id={1} stage="won" position={0} />
      </>,
    );
    await screen.findByTestId("column-new");
    await userEvent.click(screen.getByRole("button", { name: "Drop" }));
    expect(
      await screen.findByText(
        "The deal couldn't be moved, so it's back where it was. That record no longer exists.",
      ),
    ).toBeInTheDocument();
  });

  it("R-PIPE-6: a move refused as invalid gives no extra reason", async () => {
    mockApi({
      "GET /api/pipeline": board(),
      "POST /api/deals/1/move": () => ({
        status: 422,
        body: { detail: [{ field: "stage", message: "Unknown stage." }] },
      }),
    });
    renderWithApp(
      <>
        <PipelinePage />
        <MoveButton id={1} stage="won" position={0} />
      </>,
    );
    await screen.findByTestId("column-new");
    await userEvent.click(screen.getByRole("button", { name: "Drop" }));
    expect(
      await screen.findByText("The deal couldn't be moved, so it's back where it was."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Unknown stage/)).not.toBeInTheDocument();
  });

  it("a move before the board has loaded does nothing", async () => {
    const { calls } = mockApi({});
    renderWithApp(<MoveButton id={1} stage="won" position={0} />);
    await userEvent.click(screen.getByRole("button", { name: "Drop" }));
    expect(calls).toEqual([]);
  });
});
