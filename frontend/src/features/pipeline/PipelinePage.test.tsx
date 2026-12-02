import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { DealRow, Pipeline } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { useMoveDeal } from "./api";
import { applyMove } from "./board";
import { PipelinePage } from "./PipelinePage";

const deal = (id: number, stage: DealRow["stage"], value: number, probability: number, extra: Partial<DealRow> = {}): DealRow => ({
  id, name: `Deal ${id}`, stage, value, probability, close_date: "2027-01-15", position: 0, furthest_stage: stage,
  organization_id: null, contact_id: null, created_at: "", updated_at: "", organization_name: "Acme",
  contact_name: "Ada Lovelace", is_late: false, ...extra,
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
  return { columns: filled, totals: { open_value: 70000, expected_revenue: 11500, open_count: 3 }, closed_window_days: 90 };
}

/** Moves a card the way a drop does, through the real hook. */
function MoveButton({ id, stage, position }: { id: number; stage: DealRow["stage"]; position: number }) {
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

    answer({ body: applyMove(board(), { id: 2, stage: "negotiation", position: 0 }, "2026-11-30") });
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
    expect(await screen.findByText(/The deal couldn't be moved, so it's back where it was\./)).toBeInTheDocument();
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
    mockApi({ "GET /api/pipeline": board(), "GET /api/organizations": [], "GET /api/contacts": [] });
    renderWithApp(<PipelinePage />);
    await userEvent.click(await screen.findByRole("button", { name: "Add deal to Proposal" }));
    expect(await screen.findByRole("combobox", { name: "Stage" })).toHaveValue("proposal");
  });
});
