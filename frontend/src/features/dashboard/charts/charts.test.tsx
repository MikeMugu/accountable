import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cloneElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { PipelineDonut } from "./PipelineDonut";
import { RevenueLine } from "./RevenueLine";
import { WonLostBars } from "./WonLostBars";

// jsdom has no layout, so give the charts a fixed size instead of measuring their container.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
      cloneElement(children, { width: 600, height: 230 } as object),
  };
});

const months = [
  { month: "2026-10", won_value: 12000, won_count: 2, lost_count: 1 },
  { month: "2026-11", won_value: 0, won_count: 0, lost_count: 3 },
  { month: "2026-12", won_value: 48000, won_count: 4, lost_count: 0 },
];

describe("RevenueLine", () => {
  it("R-DASH-2: labels the months and shows the latest month's revenue", () => {
    render(<RevenueLine months={months} />);
    const chart = within(screen.getByRole("img", { name: "Revenue won per month" }));
    expect(chart.getByText("Oct")).toBeInTheDocument();
    expect(chart.getByText("Dec")).toBeInTheDocument();
    expect(chart.getByText("December 2026")).toBeInTheDocument();
    expect(chart.getByText("$48,000")).toBeInTheDocument();
  });
});

describe("WonLostBars", () => {
  it("R-DASH-3: labels the months on the axis", () => {
    render(<WonLostBars months={months} />);
    const chart = within(screen.getByRole("img", { name: "Deals won and lost per month" }));
    expect(chart.getByText("Oct")).toBeInTheDocument();
    expect(chart.getByText("Nov")).toBeInTheDocument();
  });

  it("R-DASH-3: hovering a month shows how many deals were won and lost in it", async () => {
    render(<WonLostBars months={months} />);
    expect(screen.queryByText(/won ·/)).toBeNull();
    const surface = screen.getByRole("img", { name: "Deals won and lost per month" });
    // Right-hand third of the chart: the last month.
    fireEvent.mouseMove(surface.querySelector("svg")!, { clientX: 550, clientY: 100 });
    expect(await screen.findByText("4 won · 0 lost")).toBeInTheDocument();
    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });
});

const pipeline = [
  { stage: "new" as const, value: 30000, expected: 1500, count: 3 },
  { stage: "qualified" as const, value: 0, expected: 0, count: 0 },
  { stage: "proposal" as const, value: 20000, expected: 5000, count: 2 },
  { stage: "negotiation" as const, value: 2500, expected: 1500, count: 1 },
];

describe("PipelineDonut", () => {
  it("R-DASH-5: shows the open total and every stage with its value and expected revenue", () => {
    render(<PipelineDonut stages={pipeline} onOpen={vi.fn()} />);
    expect(screen.getByText("$53k")).toBeInTheDocument();
    expect(screen.getByText("open value")).toBeInTheDocument();
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByText("exp $5k")).toBeInTheDocument();
    expect(screen.getByText("$2.5k")).toBeInTheDocument();
  });

  it("R-DASH-5: clicking the donut goes to the pipeline", async () => {
    const onOpen = vi.fn();
    render(<PipelineDonut stages={pipeline} onOpen={onOpen} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Open pipeline $53k. Go to the pipeline" }),
    );
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
