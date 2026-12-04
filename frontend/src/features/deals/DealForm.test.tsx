import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ContactRow, OrganizationRow } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { DealFields, groupContacts } from "./DealForm";

const stamp = { created_at: "", updated_at: "" };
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
const contact = (
  id: number,
  name: string,
  organization_id: number | null,
  organization_name: string | null,
): ContactRow => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: "lead",
  organization_id,
  organization_name,
  ...stamp,
});

const organizations = [org(1, "Acme"), org(2, "Bluefin")];
const contacts = [
  contact(10, "Ada", 2, "Bluefin"),
  contact(11, "Bea", 1, "Acme"),
  contact(12, "Cy", null, null),
  contact(13, "Dee", 1, "Acme"),
];

function renderForm(defaults = {}) {
  return renderWithApp(
    <DealFields
      organizations={organizations}
      contacts={contacts}
      onDone={vi.fn()}
      defaults={defaults}
    />,
  );
}

const optionLabels = (select: HTMLElement, group: string) =>
  within(within(select).getByRole("group", { name: group }))
    .getAllByRole("option")
    .map((o) => o.textContent);

describe("DealForm", () => {
  it("R-REC-6: lists the contacts at the chosen organization first, and anyone can still be picked", async () => {
    renderForm();
    const org = screen.getByRole("combobox", { name: /Organization/ });
    const main = screen.getByRole("combobox", { name: /Main contact/ });
    expect(within(main).queryByRole("group", { name: /^At / })).toBeNull();

    await userEvent.selectOptions(org, "1");
    expect(optionLabels(main, "At Acme")).toEqual(["Bea", "Dee"]);
    expect(optionLabels(main, "Everyone else")).toEqual(["Ada, Bluefin", "Cy"]);
    await userEvent.selectOptions(main, "10");
    expect(main).toHaveValue("10");
    expect(org).toHaveValue("1");
  });

  it("R-REC-6: picking a contact fills in an empty organization", async () => {
    renderForm();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /Main contact/ }), "10");
    expect(screen.getByRole("combobox", { name: /Organization/ })).toHaveValue("2");
  });

  it("R-STG-1: changing the stage brings its probability", async () => {
    renderForm();
    const probability = screen.getByRole("textbox", { name: /Probability/ });
    expect(probability).toHaveValue("5");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Stage" }), "negotiation");
    expect(probability).toHaveValue("60");
    await userEvent.clear(probability);
    await userEvent.type(probability, "42");
    expect(probability).toHaveValue("42");
  });

  it("R-REC-5: a deal added from a column starts at that stage", () => {
    renderForm({ stage: "proposal" });
    expect(screen.getByRole("combobox", { name: "Stage" })).toHaveValue("proposal");
    expect(screen.getByRole("textbox", { name: /Probability/ })).toHaveValue("25");
  });

  it("sends the deal to the API", async () => {
    const { calls } = mockApi({ "POST /api/deals": () => ({ status: 201, body: { id: 5 } }) });
    renderForm();
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Renewal");
    await userEvent.type(screen.getByRole("textbox", { name: /Value/ }), "12,500");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.body).toEqual({
      name: "Renewal",
      stage: "new",
      value: 12500,
      probability: 5,
      close_date: null,
      organization_id: null,
      contact_id: null,
    });
  });

  it("groups contacts with no organization chosen", () => {
    expect(groupContacts(contacts, "").atOrganization).toEqual([]);
    expect(groupContacts(contacts, "2").atOrganization.map((c) => c.name)).toEqual(["Ada"]);
  });
});
