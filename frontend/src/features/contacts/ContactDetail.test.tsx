import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import type { ContactDetail as Contact, DealRow, OrganizationRow } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { ContactDetail } from "./ContactDetail";

const stamp = { created_at: "", updated_at: "" };
const deal = (id: number, name: string, extra: Partial<DealRow> = {}): DealRow => ({
  id,
  name,
  stage: "proposal",
  value: 48000,
  probability: 25,
  close_date: null,
  position: 0,
  furthest_stage: "proposal",
  organization_id: 7,
  contact_id: 1,
  organization_name: "Acme",
  contact_name: "Ada Lovelace",
  is_late: false,
  ...stamp,
  ...extra,
});
const organizations: OrganizationRow[] = [
  {
    id: 7,
    name: "Acme",
    website: null,
    industry: null,
    notes: null,
    contact_count: 1,
    open_deal_count: 1,
    open_value: 48000,
    ...stamp,
  },
];

const ada: Contact = {
  id: 1,
  name: "Ada Lovelace",
  email: "ada@acme.com",
  phone: "555-0101",
  job_title: "CTO",
  status: "qualified",
  organization_id: 7,
  organization: { id: 7, name: "Acme" },
  deals: [deal(20, "Acme renewal"), deal(21, "Acme expansion", { stage: "won", value: 950 })],
  created_at: "2026-12-01T10:00:00Z",
  created_by_name: "Priya Shah",
  updated_at: "2026-12-04T15:00:00Z",
  updated_by_name: "Sam Lee",
};
const bare: Contact = {
  ...ada,
  id: 2,
  name: "Cy Young",
  email: null,
  phone: null,
  job_title: null,
  status: "lead",
  organization_id: null,
  organization: null,
  deals: [],
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderDetail(contact: Contact, routes = {}) {
  const api = mockApi({
    [`GET /api/contacts/${contact.id}`]: contact,
    [`GET /api/contacts/${contact.id}/timeline`]: [],
    "GET /api/organizations": organizations,
    ...routes,
  });
  renderWithApp(
    <Routes>
      <Route path="/contacts/:id" element={<ContactDetail />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { route: `/contacts/${contact.id}` },
  );
  return api;
}

describe("ContactDetail", () => {
  it("R-WHO-2: shows who added the contact and who last changed it", async () => {
    renderDetail(ada);
    const details = within(await screen.findByRole("region", { name: "Details" }));
    expect(details.getByText(/Added by Priya Shah/)).toHaveTextContent("Dec 1, 2026");
    expect(details.getByText(/Last changed by Sam Lee/)).toHaveTextContent("Dec 4, 2026");
  });

  it("R-PAGE-2: shows the details, a link to the organization, the deals and the timeline", async () => {
    renderDetail(ada);
    expect(await screen.findByRole("heading", { name: "Ada Lovelace", level: 1 })).toBeVisible();
    expect(screen.getByText("CTO, Acme")).toBeInTheDocument();

    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/7");
    expect(details.getByRole("link", { name: "ada@acme.com" })).toHaveAttribute(
      "href",
      "mailto:ada@acme.com",
    );
    expect(details.getByText("555-0101")).toBeInTheDocument();
    expect(details.getByText("Qualified")).toBeInTheDocument();

    const deals = within(screen.getByRole("region", { name: "Deals" }));
    expect(deals.getByRole("link", { name: /Acme renewal/ })).toHaveAttribute("href", "/deals/20");
    expect(deals.getByRole("link", { name: /Acme renewal/ })).toHaveTextContent("$48k");
    expect(deals.getByRole("link", { name: /Acme expansion/ })).toHaveAttribute(
      "href",
      "/deals/21",
    );

    expect(screen.getByRole("region", { name: "Timeline" })).toBeInTheDocument();
    expect(await screen.findByText("Nothing yet")).toBeInTheDocument();
  });

  it("shows dashes for missing details and says when there are no deals", async () => {
    renderDetail(bare);
    expect(await screen.findByRole("heading", { name: "Cy Young", level: 1 })).toBeVisible();
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.queryByRole("link")).toBeNull();
    expect(details.getAllByText("-")).toHaveLength(4);
    expect(screen.getByText("No deals with this contact yet.")).toBeInTheDocument();
  });

  it("says when the contact doesn't exist, with a way back", async () => {
    mockApi({ "GET /api/contacts/99": () => ({ status: 404, body: { detail: "Not found" } }) });
    renderWithApp(
      <Routes>
        <Route path="/contacts/:id" element={<ContactDetail />} />
      </Routes>,
      { route: "/contacts/99" },
    );
    expect(await screen.findByText("Contact not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to contacts" })).toHaveAttribute(
      "href",
      "/contacts",
    );
  });

  it("R-PAGE-4: edits the contact from the page header", async () => {
    let current = ada;
    const { calls } = renderDetail(ada, {
      "GET /api/contacts/1": () => ({ body: current }),
      "PATCH /api/contacts/1": (body: unknown) => {
        current = { ...ada, ...(body as Partial<Contact>) };
        return { body: current };
      },
    });
    await screen.findByRole("heading", { name: "Ada Lovelace", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const form = within(await screen.findByRole("dialog", { name: "Edit contact" }));
    await form.findByRole("combobox", { name: /Organization/ });
    expect(form.getByRole("textbox", { name: "Name" })).toHaveValue("Ada Lovelace");
    await userEvent.selectOptions(form.getByRole("combobox", { name: "Status" }), "customer");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toMatchObject({ status: "customer" });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(await details.findByText("Customer")).toBeInTheDocument();
  });

  it("R-PAGE-4 and R-DEL-1: deleting asks first, then goes back to the contacts table", async () => {
    const { calls } = renderDetail(ada, {
      "GET /api/contacts/1/delete-preview": { deals: 2, activities: 1 },
      "DELETE /api/contacts/1": () => ({ status: 204 }),
    });
    await screen.findByRole("heading", { name: "Ada Lovelace", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete contact?" }));
    expect(
      await dialog.findByText(
        /2 deals will be kept, with no main contact\. 1 activity will be deleted\./,
      ),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("At /contacts")).toBeInTheDocument();
    expect(screen.getByText("Contact deleted")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/contacts/1")).toBe(true);
  });

  it("closes the delete dialog on Cancel and stays on the page", async () => {
    const { calls } = renderDetail(ada, {
      "GET /api/contacts/1/delete-preview": { deals: 0, activities: 0 },
    });
    await screen.findByRole("heading", { name: "Ada Lovelace", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete contact?" }));
    expect(await dialog.findByText(/It has no deals or activities\./)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ada Lovelace", level: 1 })).toBeVisible();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });
});
