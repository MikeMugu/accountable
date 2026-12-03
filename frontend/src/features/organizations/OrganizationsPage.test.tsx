import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useParams } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { OrganizationRow } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

const stamp = { created_at: "", updated_at: "" };
const org = (id: number, name: string, extra: Partial<OrganizationRow> = {}): OrganizationRow => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...stamp,
  ...extra,
});

const acme = org(1, "Acme", {
  website: "https://acme.example.com",
  industry: "Manufacturing",
  notes: "Big account",
  contact_count: 4,
  open_deal_count: 2,
  open_value: 75000,
});
const bluefin = org(2, "Bluefin");

function OrganizationPageProbe() {
  return <p>Organization page {useParams().id}</p>;
}

function renderPage(organizations: OrganizationRow[] = [bluefin, acme], routes = {}) {
  const api = mockApi({ "GET /api/organizations": organizations, ...routes });
  renderWithApp(
    <Routes>
      <Route path="/organizations" element={<OrganizationsPage />} />
      <Route path="/organizations/:id" element={<OrganizationPageProbe />} />
    </Routes>,
    { route: "/organizations" },
  );
  return api;
}

const names = () =>
  within(screen.getByRole("table", { name: "Organizations" }))
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]!.textContent);
const rowOf = (name: string) => screen.getByText(name).closest("tr")!;

describe("OrganizationsPage", () => {
  it("lists organizations by name with their figures", async () => {
    renderPage();
    await screen.findByRole("table", { name: "Organizations" });
    expect(screen.getByRole("heading", { name: "Organizations" })).toBeInTheDocument();
    expect(screen.getByText("2 organizations")).toBeInTheDocument();
    expect(names()).toEqual(["Acme", "Bluefin"]);

    const acmeRow = within(rowOf("Acme"));
    expect(acmeRow.getByText("Manufacturing")).toBeInTheDocument();
    expect(acmeRow.getByText("4")).toBeInTheDocument();
    expect(acmeRow.getByText("2")).toBeInTheDocument();
    expect(acmeRow.getByText("$75,000")).toBeInTheDocument();
    const site = acmeRow.getByRole("link", { name: "acme.example.com" });
    expect(site).toHaveAttribute("href", "https://acme.example.com");
    expect(site).toHaveAttribute("target", "_blank");

    const blank = within(rowOf("Bluefin")).getAllByRole("cell");
    expect(blank.slice(1, 3).map((c) => c.textContent)).toEqual(["-", "-"]);
  });

  it("following the website link doesn't open the organization's page", async () => {
    renderPage();
    await screen.findByRole("table", { name: "Organizations" });
    const site = screen.getByRole("link", { name: "acme.example.com" });
    // jsdom can't navigate away; stop the default so only the row's own handler could react.
    site.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(site);
    expect(screen.queryByText(/Organization page/)).toBeNull();
  });

  it("searches by name, industry or website, but not by the figures", async () => {
    renderPage();
    await screen.findByRole("table", { name: "Organizations" });
    const search = screen.getByRole("searchbox", { name: "Search organizations" });
    await userEvent.type(search, "manufact");
    expect(names()).toEqual(["Acme"]);
    await userEvent.clear(search);
    await userEvent.type(search, "75000");
    expect(names()).toEqual([]);
  });

  it("invites the user to add organizations when there are none", async () => {
    renderPage([]);
    expect(
      await screen.findByText("No organizations yet. Add the companies you work with."),
    ).toBeInTheDocument();
    expect(screen.getByText("0 organizations")).toBeInTheDocument();
  });

  it("R-TBL-4: clicking a row opens the organization's page", async () => {
    renderPage();
    await userEvent.click(await screen.findByText("Bluefin"));
    expect(await screen.findByText("Organization page 2")).toBeInTheDocument();
  });

  it("R-TBL-3: adds an organization through the form", async () => {
    const { calls } = renderPage(undefined, {
      "POST /api/organizations": () => ({ status: 201, body: { id: 3 } }),
    });
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    const form = within(await screen.findByRole("dialog", { name: "Add organization" }));
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "Copperleaf");
    await userEvent.type(form.getByRole("textbox", { name: /Website/ }), "copperleaf.io");
    await userEvent.type(form.getByRole("textbox", { name: /Notes/ }), "Met at the expo");
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Organization added")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      name: "Copperleaf",
      website: "copperleaf.io",
      industry: null,
      notes: "Met at the expo",
    });
  });

  it("R-REC-1: won't save an organization without a name", async () => {
    const { calls } = renderPage();
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    const form = within(await screen.findByRole("dialog", { name: "Add organization" }));
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "   ");
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    expect(form.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription(
      "This field is required",
    );
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("shows a server error that belongs to no field above the buttons", async () => {
    renderPage(undefined, {
      "POST /api/organizations": () => ({ status: 500, body: null }),
    });
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    const form = within(await screen.findByRole("dialog", { name: "Add organization" }));
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "Copperleaf");
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    expect(await form.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
    expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  });

  it("R-TBL-3: edits an organization from its row, starting from the saved values", async () => {
    const { calls } = renderPage(undefined, {
      "PATCH /api/organizations/1": () => ({ body: acme }),
    });
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Edit Acme" }));
    const form = within(await screen.findByRole("dialog", { name: "Edit organization" }));
    expect(form.getByRole("textbox", { name: "Name" })).toHaveValue("Acme");
    expect(form.getByRole("textbox", { name: /Website/ })).toHaveValue("https://acme.example.com");
    expect(form.getByRole("textbox", { name: /Industry/ })).toHaveValue("Manufacturing");
    expect(form.getByRole("textbox", { name: /Notes/ })).toHaveValue("Big account");

    const industry = form.getByRole("textbox", { name: /Industry/ });
    await userEvent.clear(industry);
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({
      name: "Acme",
      website: "https://acme.example.com",
      industry: null,
      notes: "Big account",
    });
  });

  it("R-DEL-1: deletes an organization from its row after asking", async () => {
    let organizations = [acme, bluefin];
    const { calls } = renderPage(undefined, {
      "GET /api/organizations": () => ({ body: organizations }),
      "GET /api/organizations/1/delete-preview": { contacts: 4, deals: 2 },
      "DELETE /api/organizations/1": () => {
        organizations = [bluefin];
        return { status: 204 };
      },
    });
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete organization?" }));
    expect(
      await dialog.findByText(/4 contacts and 2 deals will be kept, with no organization\./),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/organizations/1")).toBe(
      true,
    );
    await vi.waitFor(() => expect(names()).toEqual(["Bluefin"]));
  });

  it("keeps the organization when the delete is cancelled", async () => {
    const { calls } = renderPage(undefined, {
      "GET /api/organizations/2/delete-preview": { contacts: 0, deals: 0 },
    });
    await screen.findByRole("table", { name: "Organizations" });
    await userEvent.click(screen.getByRole("button", { name: "Delete Bluefin" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Delete organization?" }));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    expect(names()).toEqual(["Acme", "Bluefin"]);
  });
});
