import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import type { DealRow } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { DealsPage } from "./DealsPage";

const deal = (over: Partial<DealRow> & Pick<DealRow, "id" | "name">): DealRow => ({
  close_date: null,
  contact_id: null,
  contact_name: null,
  created_at: "",
  updated_at: "",
  furthest_stage: "new",
  is_late: false,
  organization_id: null,
  organization_name: null,
  position: 0,
  probability: 10,
  stage: "new",
  value: 0,
  ...over,
});

const deals: DealRow[] = [
  deal({
    id: 1,
    name: "Renewal",
    stage: "proposal",
    value: 48000,
    probability: 50,
    close_date: "2026-11-20",
    is_late: true,
    organization_id: 1,
    organization_name: "Acme",
    contact_id: 1,
    contact_name: "Ada Lovelace",
  }),
  deal({ id: 2, name: "Pilot", stage: "new", value: 12000, close_date: "2026-12-15" }),
  deal({ id: 3, name: "Expansion", stage: "won", value: 90000, probability: 100 }),
];

function renderPage() {
  return renderWithApp(
    <Routes>
      <Route path="/deals" element={<DealsPage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    { route: "/deals" },
  );
}

const table = () => screen.getByRole("table", { name: "Deals" });
const names = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]!.textContent);
const rowFor = (name: string) => within(table()).getByText(name).closest("tr")!;

describe("DealsPage", () => {
  it("counts the deals and the late ones, sorted by close date with undated deals first", async () => {
    mockApi({ "GET /api/deals": deals });
    renderPage();
    expect(await screen.findByText("3 deals, 1 running late")).toBeInTheDocument();
    expect(names()).toEqual(["Expansion", "Renewal", "Pilot"]);
  });

  it("R-TBL-6 and R-STG-6: shows each column, with a late deal marked and blanks as a dash", async () => {
    mockApi({ "GET /api/deals": deals });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });

    const renewal = within(rowFor("Renewal"));
    expect(renewal.getByText("Acme")).toBeInTheDocument();
    expect(renewal.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(renewal.getByText("Proposal")).toBeInTheDocument();
    expect(renewal.getByText("$48,000")).toBeInTheDocument();
    expect(renewal.getByText("50%")).toBeInTheDocument();
    expect(renewal.getByText("Nov 20, 2026")).toBeInTheDocument();
    expect(renewal.getByText("Late")).toBeInTheDocument();

    const pilot = within(rowFor("Pilot"));
    expect(pilot.getByText("Dec 15, 2026")).toBeInTheDocument();
    expect(pilot.queryByText("Late")).not.toBeInTheDocument();
    // No organization, no contact and (for Expansion) no close date show as "-".
    expect(pilot.getAllByText("-")).toHaveLength(2);
    expect(within(rowFor("Expansion")).getAllByText("-")).toHaveLength(3);
  });

  it("R-TBL-2: sorts the stage column in pipeline order, not alphabetically", async () => {
    mockApi({ "GET /api/deals": deals });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });
    await userEvent.click(
      within(screen.getByRole("columnheader", { name: "Stage" })).getByRole("button"),
    );
    expect(names()).toEqual(["Pilot", "Renewal", "Expansion"]);
  });

  it("R-TBL-1: the search box filters the deals as you type", async () => {
    mockApi({ "GET /api/deals": deals });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });
    await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), "acme");
    expect(names()).toEqual(["Renewal"]);
  });

  it("says when there are no deals yet", async () => {
    mockApi({ "GET /api/deals": [] });
    renderPage();
    expect(
      await screen.findByText("No deals yet. Add one to start your pipeline."),
    ).toBeInTheDocument();
    expect(screen.getByText("0 deals")).toBeInTheDocument();
  });

  it("R-TBL-4: clicking a row opens the deal's page", async () => {
    mockApi({ "GET /api/deals": deals });
    renderPage();
    await userEvent.click(await screen.findByText("Pilot"));
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });

  it("R-TBL-3: Add deal opens an empty form, and a row's edit opens it filled in", async () => {
    mockApi({ "GET /api/deals": deals, "GET /api/organizations": [], "GET /api/contacts": [] });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });

    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    const add = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(add).findByLabelText("Name")).toHaveValue("");
    await userEvent.click(within(add).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Edit Renewal" }));
    const edit = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(await within(edit).findByLabelText("Name")).toHaveValue("Renewal");
  });

  it("R-DEL-1 and R-DEL-4: deleting asks first, then removes the deal and says so", async () => {
    let remaining = deals;
    const { calls } = mockApi({
      "GET /api/deals": () => ({ body: remaining }),
      "GET /api/deals/2/delete-preview": { activities: 3 },
      "DELETE /api/deals/2": () => {
        remaining = deals.filter((d) => d.id !== 2);
        return { status: 204 };
      },
    });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });

    await userEvent.click(screen.getByRole("button", { name: "Delete Pilot" }));
    const dialog = screen.getByRole("dialog", { name: "Delete deal?" });
    expect(
      await within(dialog).findByText(/3 activities and its stage history will be deleted\./),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("2 deals, 1 running late")).toBeInTheDocument();
    expect(names()).toEqual(["Expansion", "Renewal"]);
  });

  it("closing the delete dialog with Cancel keeps the deal", async () => {
    const { calls } = mockApi({
      "GET /api/deals": deals,
      "GET /api/deals/2/delete-preview": { activities: 0 },
    });
    renderPage();
    await screen.findByRole("table", { name: "Deals" });
    await userEvent.click(screen.getByRole("button", { name: "Delete Pilot" }));
    await screen.findByText(/Its stage history will be deleted\./);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    expect(names()).toContain("Pilot");
  });
});
