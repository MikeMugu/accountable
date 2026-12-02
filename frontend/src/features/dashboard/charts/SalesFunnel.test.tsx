import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FUNNEL, funnelGeometry, SalesFunnel } from "./SalesFunnel";

const stages = [
  { stage: "new" as const, value: 1000, count: 30 },
  { stage: "qualified" as const, value: 830, count: 26 },
  { stage: "proposal" as const, value: 500, count: 20 },
  { stage: "negotiation" as const, value: 10, count: 2 },
];

describe("funnelGeometry", () => {
  it("R-DASH-4: each top edge follows its value and each bottom edge the next stage's", () => {
    const rows = funnelGeometry(stages);
    expect(rows[0]!.top).toBe(FUNNEL.funnelWidth);
    expect(rows[1]!.top).toBeCloseTo(FUNNEL.funnelWidth * 0.83);
    expect(rows[0]!.bottom).toBe(rows[1]!.top);
    expect(rows[1]!.bottom).toBe(rows[2]!.top);
  });

  it("keeps tiny stages visible and tapers the last one", () => {
    const rows = funnelGeometry(stages);
    expect(rows[3]!.top).toBe(FUNNEL.minWidth);
    expect(rows[2]!.bottom).toBe(FUNNEL.minWidth);
    expect(rows[3]!.bottom).toBeCloseTo(FUNNEL.minWidth * FUNNEL.taper);
  });

  it("gives the share carried from the stage before", () => {
    expect(funnelGeometry(stages).map((r) => r.carried)).toEqual([null, 83, 60, 2]);
  });

  it("copes with an empty funnel", () => {
    const rows = funnelGeometry(stages.map((s) => ({ ...s, value: 0, count: 0 })));
    expect(rows.every((r) => r.top === FUNNEL.minWidth)).toBe(true);
    expect(rows.map((r) => r.carried)).toEqual([null, null, null, null]);
  });

  it("stacks the rows with a gap", () => {
    const rows = funnelGeometry(stages);
    expect(rows[1]!.y0).toBe(FUNNEL.rowHeight + FUNNEL.gap);
  });
});

describe("SalesFunnel", () => {
  it("labels each stage with its value, deals and share", () => {
    render(<SalesFunnel stages={stages} />);
    expect(screen.getByRole("img", { name: "Sales funnel" })).toBeInTheDocument();
    expect(screen.getByText("30 deals")).toBeInTheDocument();
    expect(screen.getByText("83%")).toBeInTheDocument();
    expect(screen.getByText("of Qualified")).toBeInTheDocument();
    expect(screen.getByText("$830")).toBeInTheDocument();
  });
});
