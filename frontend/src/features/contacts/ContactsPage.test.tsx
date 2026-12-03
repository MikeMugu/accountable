import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useParams } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { ContactRow, OrganizationRow } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { ContactsPage } from "./ContactsPage";

const stamp = { created_at: "", updated_at: "" };
const contact = (id: number, name: string, extra: Partial<ContactRow> = {}): ContactRow => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: "lead",
  organization_id: null,
  organization_name: null,
  ...stamp,
  ...extra,
});
const org = (id: number, name: string): OrganizationRow => ({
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

const ada = contact(1, "Ada Lovelace", {
  email: "ada@acme.com",
  phone: "555-0101",
  job_title: "CTO",
  status: "customer",
  organization_id: 7,
  organization_name: "Acme",
});
const cy = contact(2, "Cy Young", { status: "lead" });
const bea = contact(3, "Bea Arthur", { status: "qualified" });
const organizations = [org(7, "Acme"), org(8, "Bluefin")];

function ContactPageProbe() {
  return <p>Contact page {useParams().id}</p>;
}

function renderPage(contacts: ContactRow[] = [ada, cy, bea], routes = {}) {
  const api = mockApi({
    "GET /api/contacts": contacts,
    "GET /api/organizations": organizations,
    ...routes,
  });
  const view = renderWithApp(
    <Routes>
      <Route path="/contacts" element={<ContactsPage />} />
      <Route path="/contacts/:id" element={<ContactPageProbe />} />
    </Routes>,
    { route: "/contacts" },
  );
  return { ...api, ...view };
}

const table = () => screen.getByRole("table", { name: "Contacts" });
const names = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]!.textContent);
const rowOf = (name: string) => screen.getByText(name).closest("tr")!;

describe("ContactsPage", () => {
  it("lists contacts sorted by name, with a count and their details", async () => {
    renderPage();
    expect(await screen.findByRole("table", { name: "Contacts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Contacts" })).toBeInTheDocument();
    expect(screen.getByText("3 contacts")).toBeInTheDocument();
    expect(names()).toEqual(["Ada Lovelace", "Bea Arthur", "Cy Young"]);

    const adaRow = within(rowOf("Ada Lovelace"));
    expect(adaRow.getByText("Acme")).toBeInTheDocument();
    expect(adaRow.getByText("CTO")).toBeInTheDocument();
    expect(adaRow.getByText("ada@acme.com")).toBeInTheDocument();
    expect(adaRow.getByText("555-0101")).toBeInTheDocument();
    expect(adaRow.getByText("Customer")).toBeInTheDocument();

    // Missing details show a dash rather than an empty cell.
    const cyCells = within(rowOf("Cy Young")).getAllByRole("cell");
    expect(cyCells.slice(1, 5).map((c) => c.textContent)).toEqual(["-", "-", "-", "-"]);
  });

  it("sorts by status in pipeline order, not alphabetically", async () => {
    renderPage();
    await screen.findByRole("table", { name: "Contacts" });
    const heading = screen.getByRole("columnheader", { name: "Status" });
    await userEvent.click(within(heading).getByRole("button"));
    expect(names()).toEqual(["Cy Young", "Bea Arthur", "Ada Lovelace"]);
  });

  it("R-TBL-5: filters by status, and says when no contact has that status", async () => {
    renderPage([ada, cy]);
    await screen.findByRole("table", { name: "Contacts" });
    const filter = screen.getByRole("group", { name: "Filter by status" });
    expect(within(filter).getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(filter).getByRole("button", { name: "Customer" }));
    expect(names()).toEqual(["Ada Lovelace"]);
    await userEvent.click(within(filter).getByRole("button", { name: "Qualified" }));
    expect(screen.getByText("No qualified contacts.")).toBeInTheDocument();
  });

  it("searches the contacts", async () => {
    renderPage();
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.type(screen.getByRole("searchbox", { name: "Search contacts" }), "acme");
    expect(names()).toEqual(["Ada Lovelace"]);
  });

  it("invites the user to add contacts when there are none", async () => {
    renderPage([]);
    expect(
      await screen.findByText("No contacts yet. Add the people you deal with."),
    ).toBeInTheDocument();
    expect(screen.getByText("0 contacts")).toBeInTheDocument();
  });

  it("shows a loading state until the contacts arrive", () => {
    renderPage();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("R-TBL-4: clicking a row opens the contact's page", async () => {
    renderPage();
    await userEvent.click(await screen.findByText("Bea Arthur"));
    expect(await screen.findByText("Contact page 3")).toBeInTheDocument();
  });

  it("R-TBL-3: adds a contact through the form and confirms it", async () => {
    const { calls } = renderPage(undefined, {
      "POST /api/contacts": () => ({ status: 201, body: { id: 9 } }),
    });
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    const dialog = await screen.findByRole("dialog", { name: "Add contact" });
    const form = within(dialog);
    const orgSelect = await form.findByRole("combobox", { name: /Organization/ });
    expect(form.getByRole("combobox", { name: "Status" })).toHaveValue("lead");
    expect(orgSelect).toHaveValue("");

    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "  Dee Dee  ");
    await userEvent.type(form.getByRole("textbox", { name: /Email/ }), "dee@bluefin.io");
    await userEvent.selectOptions(form.getByRole("combobox", { name: "Status" }), "qualified");
    await userEvent.selectOptions(orgSelect, "Bluefin");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Contact added")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      name: "Dee Dee",
      email: "dee@bluefin.io",
      phone: null,
      job_title: null,
      status: "qualified",
      organization_id: 8,
    });
  });

  it("R-REC-1 and R-REC-2: won't save without a name or with a bad email", async () => {
    const { calls } = renderPage();
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    const form = within(await screen.findByRole("dialog", { name: "Add contact" }));
    await form.findByRole("combobox", { name: /Organization/ });
    await userEvent.type(form.getByRole("textbox", { name: /Email/ }), "not-an-email");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await form.findByText("This field is required")).toBeInTheDocument();
    expect(form.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription(
      "This field is required",
    );
    expect(form.getByRole("textbox", { name: /Email/ })).toHaveAccessibleDescription(
      "Enter a valid email address, like name@company.com",
    );
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("shows the server's message beside the field when it rejects a save", async () => {
    renderPage(undefined, {
      "POST /api/contacts": () => ({
        status: 422,
        body: { detail: [{ field: "email", message: "That email is already used" }] },
      }),
    });
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    const form = within(await screen.findByRole("dialog", { name: "Add contact" }));
    await form.findByRole("combobox", { name: /Organization/ });
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "Ada Again");
    await userEvent.type(form.getByRole("textbox", { name: /Email/ }), "ada@acme.com");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await form.findByText("That email is already used")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  });

  it("R-TBL-3: edits a contact from its row, starting from the saved values", async () => {
    const { calls } = renderPage(undefined, {
      "PATCH /api/contacts/1": () => ({ body: { ...ada, job_title: "CEO" } }),
    });
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));
    const form = within(await screen.findByRole("dialog", { name: "Edit contact" }));
    expect(await form.findByRole("combobox", { name: /Organization/ })).toHaveValue("7");
    expect(form.getByRole("textbox", { name: "Name" })).toHaveValue("Ada Lovelace");
    expect(form.getByRole("combobox", { name: "Status" })).toHaveValue("customer");

    const title = form.getByRole("textbox", { name: /Job title/ });
    await userEvent.clear(title);
    await userEvent.type(title, "CEO");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toMatchObject({
      name: "Ada Lovelace",
      job_title: "CEO",
      organization_id: 7,
    });
  });

  it("closes the form on Cancel without saving", async () => {
    const { calls } = renderPage();
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    const form = within(await screen.findByRole("dialog", { name: "Add contact" }));
    await form.findByRole("combobox", { name: /Organization/ });
    await userEvent.click(form.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.every((c) => c.method === "GET")).toBe(true);
  });

  it("R-DEL-1: deletes a contact from its row after asking", async () => {
    let contacts = [ada, cy];
    const { calls } = renderPage(undefined, {
      "GET /api/contacts": () => ({ body: contacts }),
      "GET /api/contacts/2/delete-preview": { deals: 0, activities: 2 },
      "DELETE /api/contacts/2": () => {
        contacts = [ada];
        return { status: 204 };
      },
    });
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Delete Cy Young" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete contact?" }));
    expect(await dialog.findByText(/2 activities will be deleted\./)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/contacts/2")).toBe(true);
    await vi.waitFor(() => expect(names()).toEqual(["Ada Lovelace"]));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the contact when the delete is cancelled", async () => {
    const { calls } = renderPage(undefined, {
      "GET /api/contacts/2/delete-preview": { deals: 1, activities: 0 },
    });
    await screen.findByRole("table", { name: "Contacts" });
    await userEvent.click(screen.getByRole("button", { name: "Delete Cy Young" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete contact?" }));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    expect(names()).toContain("Cy Young");
  });
});
