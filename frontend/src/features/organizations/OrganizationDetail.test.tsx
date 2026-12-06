import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import type {
  ContactRow,
  DealRow,
  OrganizationDetail as Organization,
  OrganizationRow,
} from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { OrganizationDetail } from "./OrganizationDetail";

const stamp = { created_at: "", updated_at: "" };
const contact = (id: number, name: string, extra: Partial<ContactRow> = {}): ContactRow => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: "lead",
  organization_id: 1,
  organization_name: "Acme",
  ...stamp,
  ...extra,
});
const deal = (id: number, name: string, extra: Partial<DealRow> = {}): DealRow => ({
  id,
  name,
  stage: "negotiation",
  value: 30000,
  probability: 60,
  close_date: null,
  position: 0,
  furthest_stage: "negotiation",
  organization_id: 1,
  contact_id: null,
  organization_name: "Acme",
  contact_name: null,
  is_late: false,
  ...stamp,
  ...extra,
});
const orgRow = (id: number, name: string): OrganizationRow => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...stamp,
});

const acme: Organization = {
  id: 1,
  name: "Acme",
  website: "https://acme.example.com",
  industry: "Manufacturing",
  notes: "Prefers email.\nQuarterly reviews.",
  contacts: [
    contact(10, "Ada Lovelace", { job_title: "CTO", status: "customer" }),
    contact(11, "Bea Arthur"),
  ],
  deals: [
    deal(20, "Acme renewal", { close_date: "2026-11-15", is_late: true }),
    deal(21, "Acme pilot", { stage: "won", value: 1200 }),
  ],
  created_at: "2026-12-01T10:00:00Z",
  created_by_name: "Sample data",
  updated_at: "2026-12-01T10:00:00Z",
  updated_by_name: "Sample data",
};
const empty: Organization = {
  ...acme,
  id: 2,
  name: "Bluefin",
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderDetail(org: Organization, routes = {}) {
  const api = mockApi({
    [`GET /api/organizations/${org.id}`]: org,
    "GET /api/organizations": [orgRow(1, "Acme"), orgRow(2, "Bluefin")],
    "GET /api/contacts": acme.contacts,
    ...routes,
  });
  renderWithApp(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationDetail />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { route: `/organizations/${org.id}` },
  );
  return api;
}

const heading = (name: string) => screen.findByRole("heading", { name, level: 1 });

describe("OrganizationDetail", () => {
  it("R-WHO-2: shows who added the organization, and no change line when unchanged", async () => {
    renderDetail(acme);
    const details = within(await screen.findByRole("region", { name: "Details" }));
    expect(details.getByText(/Added by Sample data/)).toHaveTextContent("Dec 1, 2026");
    expect(details.queryByText(/Last changed by/)).toBeNull();
  });

  it("R-PAGE-1: shows the details, contacts and deals, each linking to its page", async () => {
    renderDetail(acme);
    expect(await heading("Acme")).toBeVisible();
    expect(screen.getByText("Manufacturing · 2 contacts · 2 deals")).toBeInTheDocument();

    const details = within(screen.getByRole("region", { name: "Details" }));
    const site = details.getByRole("link", { name: "acme.example.com" });
    expect(site).toHaveAttribute("href", "https://acme.example.com");
    expect(site).toHaveAttribute("target", "_blank");
    expect(details.getByText("Manufacturing")).toBeInTheDocument();
    expect(details.getByText(/Prefers email\.\s+Quarterly reviews\./)).toBeInTheDocument();

    const contacts = within(screen.getByRole("region", { name: "Contacts" }));
    const adaLink = contacts.getByRole("link", { name: /Ada Lovelace/ });
    expect(adaLink).toHaveAttribute("href", "/contacts/10");
    expect(adaLink).toHaveTextContent("CTO");
    expect(adaLink).toHaveTextContent("Customer");
    expect(contacts.getByRole("link", { name: /Bea Arthur/ })).toHaveAttribute(
      "href",
      "/contacts/11",
    );

    const deals = within(screen.getByRole("region", { name: "Deals" }));
    const renewal = deals.getByRole("link", { name: /Acme renewal/ });
    expect(renewal).toHaveAttribute("href", "/deals/20");
    expect(renewal).toHaveTextContent("Nov 15, 2026");
    expect(renewal).toHaveTextContent("Late");
    expect(renewal).toHaveTextContent("$30,000");
    expect(renewal).toHaveTextContent("Negotiation");
    expect(deals.getByRole("link", { name: /Acme pilot/ })).toHaveTextContent("Won");
  });

  it("shows dashes for missing details and says when there are no contacts or deals", async () => {
    renderDetail(empty);
    expect(await heading("Bluefin")).toBeVisible();
    expect(screen.getByText("0 contacts · 0 deals")).toBeInTheDocument();
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.queryByRole("link")).toBeNull();
    expect(details.getAllByText("-")).toHaveLength(3);
    expect(screen.getByText("No contacts here yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
  });

  it("says when the organization doesn't exist, with a way back", async () => {
    mockApi({ "GET /api/organizations/99": () => ({ status: 404, body: { detail: "Gone" } }) });
    renderWithApp(
      <Routes>
        <Route path="/organizations/:id" element={<OrganizationDetail />} />
      </Routes>,
      { route: "/organizations/99" },
    );
    expect(await screen.findByText("Organization not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to organizations" })).toHaveAttribute(
      "href",
      "/organizations",
    );
  });

  it("R-PAGE-4: edits the organization from the page header", async () => {
    let current = empty;
    const { calls } = renderDetail(empty, {
      "GET /api/organizations/2": () => ({ body: current }),
      "PATCH /api/organizations/2": (body: unknown) => {
        current = { ...empty, ...(body as Partial<Organization>) };
        return { body: current };
      },
    });
    await heading("Bluefin");
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const form = within(await screen.findByRole("dialog", { name: "Edit organization" }));
    expect(form.getByRole("textbox", { name: "Name" })).toHaveValue("Bluefin");
    await userEvent.type(form.getByRole("textbox", { name: /Industry/ }), "Analytics");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toMatchObject({
      name: "Bluefin",
      industry: "Analytics",
    });
    expect(await screen.findByText("Analytics · 0 contacts · 0 deals")).toBeInTheDocument();
  });

  it("adds a contact that already belongs to this organization", async () => {
    const { calls } = renderDetail(acme, {
      "POST /api/contacts": () => ({ status: 201, body: { id: 12 } }),
    });
    await heading("Acme");
    const section = within(screen.getByRole("region", { name: "Contacts" }));
    await userEvent.click(section.getByRole("button", { name: "Add contact" }));
    const form = within(await screen.findByRole("dialog", { name: "Add contact" }));
    expect(await form.findByRole("combobox", { name: /Organization/ })).toHaveValue("1");
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "Cy Young");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Contact added")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({
      name: "Cy Young",
      organization_id: 1,
    });
  });

  it("adds a deal that already belongs to this organization", async () => {
    renderDetail(acme);
    await heading("Acme");
    const section = within(screen.getByRole("region", { name: "Deals" }));
    await userEvent.click(section.getByRole("button", { name: "Add deal" }));
    const form = within(await screen.findByRole("dialog", { name: "Add deal" }));
    expect(await form.findByRole("combobox", { name: /Organization/ })).toHaveValue("1");
    await userEvent.click(form.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("R-PAGE-4 and R-DEL-1: deleting asks first, then goes back to the organizations table", async () => {
    const { calls } = renderDetail(acme, {
      "GET /api/organizations/1/delete-preview": { contacts: 2, deals: 2 },
      "DELETE /api/organizations/1": () => ({ status: 204 }),
    });
    await heading("Acme");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete organization?" }));
    expect(
      await dialog.findByText(/2 contacts and 2 deals will be kept, with no organization\./),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("At /organizations")).toBeInTheDocument();
    expect(screen.getByText("Organization deleted")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/organizations/1")).toBe(
      true,
    );
  });

  it("stays on the page when the delete is cancelled", async () => {
    const { calls } = renderDetail(empty, {
      "GET /api/organizations/2/delete-preview": { contacts: 0, deals: 0 },
    });
    await heading("Bluefin");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete organization?" }));
    expect(await dialog.findByText(/It has no contacts or deals\./)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await heading("Bluefin")).toBeVisible();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });
});
