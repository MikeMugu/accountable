import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import { mockApi } from "./test/fetchMock";
import { renderWithApp } from "./test/render";

describe("App routes", () => {
  it("shows the page for the address inside the shell", async () => {
    mockApi({
      "GET /api/pipeline": {
        columns: [],
        totals: { open_value: 0, expected_revenue: 0, open_count: 0 },
        closed_window_days: 90,
      },
    });
    renderWithApp(<App />, { route: "/pipeline" });
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
  });

  it("shows Page not found for an unknown address, with a way back", async () => {
    mockApi({});
    renderWithApp(<App />, { route: "/no-such-page" });
    expect(screen.getByText("Page not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveClass("active");
  });
});
