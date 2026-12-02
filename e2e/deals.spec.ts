import { expect, money, row, test } from "./fixtures";

test.describe("Deals", () => {
  test("R-TBL-3: add a deal, then search for it", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Add deal" });
    await dialog.getByLabel("Name", { exact: true }).fill("Harbor kiosk refresh");
    await dialog.getByLabel(/^Organization/).selectOption({ label: "Saltmarsh Hotels" });
    await dialog.getByLabel(/Value/).fill("18,250");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("searchbox", { name: "Search deals" }).fill("kiosk");
    const target = row(page, "Deals", "Harbor kiosk refresh");
    await expect(target).toContainText("Saltmarsh Hotels");
    await expect(target).toContainText("$18,250");
    await expect(target).toContainText("New");
    await expect(target).toContainText("5%");
  });

  test("R-STG-6: late deals are marked in the table", async ({ page, api }) => {
    const late = (await api.get("/deals")).filter((d: { is_late: boolean }) => d.is_late);
    expect(late.length).toBeGreaterThan(0);
    await page.goto("/deals");
    for (const deal of late) await expect(row(page, "Deals", deal.name)).toContainText("Late");
    await expect(page.getByRole("table", { name: "Deals" }).getByText("Late", { exact: true })).toHaveCount(late.length);
  });

  test("R-TBL-2: sort by value, both ways", async ({ page }) => {
    await page.goto("/deals");
    const table = page.getByRole("table", { name: "Deals" });
    const heading = table.getByRole("columnheader", { name: "Value" });
    const values = async () =>
      (await table.getByRole("row").locator("td:nth-child(5)").allTextContents()).map((v) => Number(v.replace(/[$,]/g, "")));
    await heading.getByRole("button").click();
    const up = await values();
    expect(up).toEqual([...up].sort((a, b) => a - b));
    await heading.getByRole("button").click();
    expect(await values()).toEqual([...up].reverse());
  });

  test("R-STG-1: changing the stage in the form resets the probability", async ({ page, api }) => {
    const deal = (await api.get("/deals")).find((d: { name: string }) => d.name === "Route optimisation");
    expect(deal.probability).toBe(70);
    await page.goto("/deals");
    const target = row(page, "Deals", "Route optimisation");
    await target.hover();
    await target.getByRole("button", { name: "Edit Route optimisation" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit deal" });
    await expect(dialog.getByLabel(/Probability/)).toHaveValue("70");
    await dialog.getByLabel("Stage").selectOption("proposal");
    await expect(dialog.getByLabel(/Probability/)).toHaveValue("25");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(row(page, "Deals", "Route optimisation")).toContainText("Proposal");
    await expect(row(page, "Deals", "Route optimisation")).toContainText("25%");
  });

  test("R-PAGE-3: the deal page links to its organization and main contact", async ({ page, api }) => {
    const deal = await api.get(`/deals/${(await api.get("/deals")).find((d: { name: string }) => d.name === "ERP integration").id}`);
    await page.goto("/deals");
    await row(page, "Deals", "ERP integration").getByText("ERP integration").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ERP integration");
    const details = page.getByRole("region", { name: "Details" });
    await expect(details).toContainText(money(deal.value));
    await details.getByRole("link", { name: deal.contact.name }).click();
    await expect(page).toHaveURL(`/contacts/${deal.contact.id}`);
    await page.goBack();
    await details.getByRole("link", { name: deal.organization.name }).click();
    await expect(page).toHaveURL(`/organizations/${deal.organization.id}`);
  });

  test("R-DEL-4: deleting a deal removes its activities from the contact's timeline", async ({ page, api }) => {
    const contact = await api.post("/contacts", { name: "Tim Line" });
    const deal = await api.post("/deals", { name: "Doomed deal", value: 900, contact_id: contact.id });
    await api.post("/activities", { type: "email", description: "Email about the doomed deal", occurred_at: "2026-11-01T10:00:00Z", contact_id: contact.id, deal_id: deal.id });
    await api.post("/activities", { type: "note", description: "Note just about Tim", occurred_at: "2026-11-02T10:00:00Z", contact_id: contact.id });
    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Delete deal?" });
    await expect(dialog).toContainText("1 activity and its stage history will be deleted.");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/deals$/);
    await page.goto(`/contacts/${contact.id}`);
    const timeline = page.getByRole("region", { name: "Timeline" });
    await expect(timeline).toContainText("Note just about Tim");
    await expect(timeline).not.toContainText("Email about the doomed deal");
  });
});
