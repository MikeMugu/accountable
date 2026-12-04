import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { changeOnLastMonth, KpiTiles } from "./KpiTiles";

const kpis = {
  expected_revenue: 11500,
  open_count: 3,
  open_value: 70000,
  late_count: 2,
  won_value_this_month: 15000,
  won_value_last_month: 12000,
  won_count_this_month: 4,
  overdue_follow_ups: 1,
};

const ids: Record<string, string> = {
  "Expected revenue": "kpi-expected",
  "Open pipeline": "kpi-open",
  "Won this month": "kpi-won-value",
  "Deals won this month": "kpi-won-count",
};
/** A tile, checked to carry its label. */
const tile = (label: string) => {
  const el = screen.getByTestId(ids[label]!);
  expect(el).toHaveTextContent(label);
  return within(el);
};

describe("KpiTiles", () => {
  it("R-DASH-1: shows each headline figure with its context", () => {
    render(<KpiTiles kpis={kpis} />);
    expect(screen.getByRole("region", { name: "Headline figures" })).toBeInTheDocument();
    expect(tile("Expected revenue").getByText("$11,500")).toBeInTheDocument();
    expect(tile("Expected revenue").getByText("from 3 open deals")).toBeInTheDocument();
    expect(tile("Open pipeline").getByText("$70,000")).toBeInTheDocument();
    expect(tile("Open pipeline").getByText("2 deals running late")).toBeInTheDocument();
    expect(tile("Won this month").getByText("$15,000")).toBeInTheDocument();
    expect(tile("Won this month").getByText(/^\+25% on /)).toBeInTheDocument();
    expect(tile("Deals won this month").getByText("4")).toBeInTheDocument();
    expect(tile("Deals won this month").getByText("1 follow-ups overdue")).toBeInTheDocument();
  });

  it("R-DASH-1: says so when no deals are running late", () => {
    render(<KpiTiles kpis={{ ...kpis, late_count: 0 }} />);
    expect(tile("Open pipeline").getByText("No deals running late")).toBeInTheDocument();
  });
});

describe("changeOnLastMonth", () => {
  const now = new Date(2026, 11, 2);

  it("gives the change on last month as a percentage", () => {
    expect(changeOnLastMonth(15000, 12000, now)).toBe("+25% on November");
    expect(changeOnLastMonth(9000, 12000, now)).toBe("-25% on November");
    expect(changeOnLastMonth(12000, 12000, now)).toBe("+0% on November");
  });

  it("explains a month with nothing to compare against", () => {
    expect(changeOnLastMonth(5000, 0, now)).toBe("Nothing won in November");
    expect(changeOnLastMonth(0, 0, now)).toBe("Nothing won in November either");
  });
});
