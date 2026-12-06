import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import type { DealDetail as Deal } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { DealDetail } from "./DealDetail";

const renewal: Deal = {
  id: 7,
  name: "Renewal",
  stage: "negotiation",
  furthest_stage: "negotiation",
  value: 48000,
  probability: 70,
  close_date: "2026-11-20",
  is_late: true,
  organization_id: 3,
  organization_name: "Acme",
  organization: { id: 3, name: "Acme" },
  contact_id: 5,
  contact_name: "Ada Lovelace",
  contact: { id: 5, name: "Ada Lovelace" },
  position: 0,
  created_at: "2026-11-02T09:00:00Z",
  created_by_name: "Test User",
  updated_at: "2026-11-21T09:00:00Z",
  updated_by_name: "Second User",
};

const bare: Deal = {
  ...renewal,
  stage: "new",
  close_date: null,
  is_late: false,
  organization_id: null,
  organization_name: null,
  organization: null,
  contact_id: null,
  contact_name: null,
  contact: null,
};

function renderDeal() {
  return renderWithApp(
    <Routes>
      <Route path="/deals/:id" element={<DealDetail />} />
      <Route path="/deals" element={<p>Deals list</p>} />
      <Route path="/organizations/:id" element={<p>Organization page</p>} />
      <Route path="/contacts/:id" element={<p>Contact page</p>} />
    </Routes>,
    { route: "/deals/7" },
  );
}

const details = () => within(screen.getByRole("region", { name: "Details" }));

describe("DealDetail", () => {
  it("R-PAGE-3: shows the deal's details and its timeline", async () => {
    mockApi({ "GET /api/deals/7": renewal, "GET /api/deals/7/timeline": [] });
    renderDeal();

    expect(await screen.findByRole("heading", { level: 1, name: "Renewal" })).toBeInTheDocument();
    expect(details().getByText("$48,000")).toBeInTheDocument();
    expect(details().getByText("Negotiation")).toBeInTheDocument();
    expect(details().getByText("70%")).toBeInTheDocument();
    expect(details().getByText("Nov 20, 2026")).toBeInTheDocument();
    expect(details().getByText("Late")).toBeInTheDocument();
    expect(details().getByText(/Added by Test User/)).toHaveTextContent("Nov 2, 2026");
    expect(details().getByText(/Last changed by Second User/)).toHaveTextContent("Nov 21, 2026");
    expect(
      within(screen.getByRole("region", { name: "Timeline" })).getByRole("heading", {
        name: "Timeline",
      }),
    ).toBeInTheDocument();
  });

  it("R-PAGE-3: links to the organization and the main contact", async () => {
    mockApi({ "GET /api/deals/7": renewal, "GET /api/deals/7/timeline": [] });
    renderDeal();
    await userEvent.click(await screen.findByRole("link", { name: "Acme" }));
    expect(screen.getByText("Organization page")).toBeInTheDocument();
  });

  it("R-PAGE-3: the main contact link opens the contact", async () => {
    mockApi({ "GET /api/deals/7": renewal, "GET /api/deals/7/timeline": [] });
    renderDeal();
    await userEvent.click(await screen.findByRole("link", { name: "Ada Lovelace" }));
    expect(screen.getByText("Contact page")).toBeInTheDocument();
  });

  it("shows a dash for a missing organization, contact and close date", async () => {
    mockApi({ "GET /api/deals/7": bare, "GET /api/deals/7/timeline": [] });
    renderDeal();
    expect(await screen.findByText("No organization")).toBeInTheDocument();
    expect(details().getAllByText("-")).toHaveLength(3);
    expect(details().queryByRole("link")).not.toBeInTheDocument();
    expect(details().queryByText("Late")).not.toBeInTheDocument();
  });

  it("says when the deal doesn't exist, with a way back", async () => {
    mockApi({});
    renderDeal();
    expect(await screen.findByText("Deal not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Back to deals" }));
    expect(screen.getByText("Deals list")).toBeInTheDocument();
  });

  it("R-PAGE-4: Edit opens the form filled in with the deal", async () => {
    mockApi({
      "GET /api/deals/7": renewal,
      "GET /api/deals/7/timeline": [],
      "GET /api/organizations": [],
      "GET /api/contacts": [],
    });
    renderDeal();
    await screen.findByRole("heading", { level: 1, name: "Renewal" });
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(await within(dialog).findByLabelText("Name")).toHaveValue("Renewal");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("R-PAGE-4 and R-DEL-1: Delete asks first, then goes back to the deals table", async () => {
    mockApi({
      "GET /api/deals/7": renewal,
      "GET /api/deals/7/timeline": [],
      "GET /api/deals/7/delete-preview": { activities: 1 },
      "DELETE /api/deals/7": () => ({ status: 204 }),
    });
    renderDeal();
    await screen.findByRole("heading", { level: 1, name: "Renewal" });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete deal?" });
    expect(
      await within(dialog).findByText(/1 activity and its stage history will be deleted\./),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Deals list")).toBeInTheDocument();
    expect(screen.getByText("Deal deleted")).toBeInTheDocument();
  });

  it("closing the delete dialog stays on the deal", async () => {
    mockApi({
      "GET /api/deals/7": renewal,
      "GET /api/deals/7/timeline": [],
      "GET /api/deals/7/delete-preview": { activities: 0 },
    });
    renderDeal();
    await screen.findByRole("heading", { level: 1, name: "Renewal" });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Renewal" })).toBeInTheDocument();
  });
});
