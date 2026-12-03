import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cloneElement, type ReactElement } from "react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { Dashboard } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { DashboardPage } from "./DashboardPage";

// jsdom has no layout, so give the charts a fixed size instead of measuring their container.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
      cloneElement(children, { width: 600, height: 230 } as object),
  };
});

const month = (m: string, won_value: number) => ({
  month: m,
  won_value,
  won_count: won_value ? 1 : 0,
  lost_count: 0,
});

const dashboard: Dashboard = {
  today: "2026-12-02",
  kpis: {
    expected_revenue: 11500,
    open_count: 3,
    open_value: 70000,
    late_count: 0,
    won_value_this_month: 0,
    won_value_last_month: 0,
    won_count_this_month: 0,
    overdue_follow_ups: 0,
  },
  months: [month("2026-10", 20000), month("2026-11", 0), month("2026-12", 28000)],
  funnel: [
    { stage: "new", value: 70000, count: 3 },
    { stage: "qualified", value: 40000, count: 1 },
    { stage: "proposal", value: 40000, count: 1 },
    { stage: "negotiation", value: 0, count: 0 },
  ],
  pipeline: [
    { stage: "new", value: 30000, expected: 1500, count: 2 },
    { stage: "qualified", value: 0, expected: 0, count: 0 },
    { stage: "proposal", value: 40000, expected: 10000, count: 1 },
    { stage: "negotiation", value: 0, expected: 0, count: 0 },
  ],
  follow_ups: { overdue: [], upcoming: [] },
  recent: [],
};

function renderDashboard() {
  mockApi({ "GET /api/dashboard": dashboard });
  return renderWithApp(
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/pipeline" element={<h1>Pipeline board</h1>} />
    </Routes>,
  );
}

describe("DashboardPage", () => {
  it("R-DASH-1 to R-DASH-7: shows every panel once the figures arrive", async () => {
    renderDashboard();
    expect(screen.getByText("Loading your dashboard...")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Revenue won" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Headline figures" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Revenue won per month" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Deals won and lost per month" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sales funnel" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Your follow-ups" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Recent activity" })).toBeInTheDocument();
  });

  it("R-DASH-2: totals the revenue won over the months", async () => {
    renderDashboard();
    expect(await screen.findByTitle("Total over 12 months")).toHaveTextContent("$48,000");
  });

  it("R-DASH-5: clicking the pipeline donut goes to the pipeline", async () => {
    renderDashboard();
    await userEvent.click(
      await screen.findByRole("button", { name: "Open pipeline $70k. Go to the pipeline" }),
    );
    expect(await screen.findByRole("heading", { name: "Pipeline board" })).toBeInTheDocument();
  });

  it("links to the pipeline from the open pipeline panel", async () => {
    renderDashboard();
    expect(await screen.findByRole("link", { name: "Pipeline" })).toHaveAttribute(
      "href",
      "/pipeline",
    );
  });
});
