import { expect, row, test } from "./fixtures";

test.describe("Contacts", () => {
  test("R-TBL-3: add a qualified contact at an organization, then search for them", async ({ page }) => {
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).click();
    const dialog = page.getByRole("dialog", { name: "Add contact" });
    await dialog.getByLabel("Name", { exact: true }).fill("Wren Abernathy");
    await dialog.getByLabel("Status").selectOption("qualified");
    await dialog.getByLabel(/Email/).fill("wren@bluefin.io");
    await dialog.getByLabel(/Organization/).selectOption({ label: "Bluefin Analytics" });
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("searchbox", { name: "Search contacts" }).fill("wren");
    const target = row(page, "Contacts", "Wren Abernathy");
    await expect(target).toContainText("Bluefin Analytics");
    await expect(target).toContainText("Qualified");
  });

  test("R-TBL-5: filter by status, together with the search", async ({ page, api }) => {
    const all = await api.get("/contacts");
    await page.goto("/contacts");
    const rows = page.getByRole("table", { name: "Contacts" }).getByRole("row");
    for (const [label, status] of [["Lead", "lead"], ["Qualified", "qualified"], ["Customer", "customer"]]) {
      await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: label }).click();
      const expected = all.filter((c: { status: string }) => c.status === status).length;
      await expect(rows).toHaveCount(expected + 1);
      for (const text of await rows.locator("td:nth-child(6)").allTextContents()) expect(text).toBe(label);
    }
    const customer = all.find((c: { status: string }) => c.status === "customer");
    await page.getByRole("searchbox", { name: "Search contacts" }).fill(customer.name);
    await expect(rows).toHaveCount(2);
  });

  test("R-TBL-2 and R-TBL-3: sort by name descending, then edit a contact", async ({ page }) => {
    await page.goto("/contacts");
    const table = page.getByRole("table", { name: "Contacts" });
    await table.getByRole("columnheader", { name: "Name" }).getByRole("button").click();
    await expect(table.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
    const names = await table.getByRole("row").locator("td:first-child").allTextContents();
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));

    const target = row(page, "Contacts", "Zara Hussain");
    await target.hover();
    await target.getByRole("button", { name: "Edit Zara Hussain" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit contact" });
    await dialog.getByLabel(/Job title/).fill("Chief Operating Officer");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(row(page, "Contacts", "Zara Hussain")).toContainText("Chief Operating Officer");
  });

  test("R-PAGE-2: the contact page shows the organization, deals and timeline", async ({ page, api }) => {
    const deals = await api.get("/deals");
    const withContact = deals.find((d: { contact_id: number | null; organization_id: number | null }) => d.contact_id && d.organization_id);
    const contact = await api.get(`/contacts/${withContact.contact_id}`);
    const timeline = await api.get(`/contacts/${contact.id}/timeline`);
    await page.goto("/contacts");
    await row(page, "Contacts", contact.name).getByText(contact.name).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(contact.name);
    const details = page.getByRole("region", { name: "Details" });
    await expect(details.getByRole("link", { name: contact.organization.name })).toBeVisible();
    await expect(page.getByRole("region", { name: "Deals" }).getByRole("link")).toHaveCount(contact.deals.length);
    await expect(page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry")).toHaveCount(timeline.length);
    await details.getByRole("link", { name: contact.organization.name }).click();
    await expect(page).toHaveURL(`/organizations/${contact.organization.id}`);
  });

  test("R-DEL-3: deleting keeps their deals and removes their activities", async ({ page, api }) => {
    const contact = await api.post("/contacts", { name: "Dana Gone" });
    const deal = await api.post("/deals", { name: "Dana's deal", value: 500, contact_id: contact.id });
    await api.post("/activities", { type: "call", description: "Shared call with Dana", occurred_at: "2026-11-01T10:00:00Z", contact_id: contact.id, deal_id: deal.id });
    await page.goto("/contacts");
    const target = row(page, "Contacts", "Dana Gone");
    await target.hover();
    await target.getByRole("button", { name: "Delete Dana Gone" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete contact?" });
    await expect(dialog).toContainText("1 deal will be kept, with no main contact. 1 activity will be deleted.");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(row(page, "Contacts", "Dana Gone")).toHaveCount(0);

    await page.goto(`/deals/${deal.id}`);
    await expect(page.getByRole("region", { name: "Details" })).toContainText("Main contact");
    await expect(page.getByRole("region", { name: "Timeline" })).not.toContainText("Shared call with Dana");
    expect((await api.get(`/deals/${deal.id}`)).contact_id).toBeNull();
  });
});
