import { expect, row, test } from "./fixtures";

test.describe("Organizations", () => {
  test("R-TBL-3: add, then find it by searching (R-TBL-1)", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    const dialog = page.getByRole("dialog", { name: "Add organization" });
    await dialog.getByLabel("Name", { exact: true }).fill("Zephyr Robotics");
    await dialog.getByLabel(/Website/).fill("zephyr.io");
    await dialog.getByLabel(/Industry/).fill("Robotics");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Organization added")).toBeVisible();

    await page.getByRole("searchbox", { name: "Search organizations" }).fill("ZEPH");
    const rows = page.getByRole("table", { name: "Organizations" }).getByRole("row");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(1)).toContainText("Zephyr Robotics");
    await expect(rows.nth(1).getByRole("link", { name: "zephyr.io" })).toHaveAttribute("href", "https://zephyr.io");
  });

  test("R-TBL-2: sort by a heading, then reverse it", async ({ page }) => {
    await page.goto("/organizations");
    const table = page.getByRole("table", { name: "Organizations" });
    const heading = table.getByRole("columnheader", { name: "Open value" });
    await heading.getByRole("button").click();
    await expect(heading).toHaveAttribute("aria-sort", "ascending");
    const values = async () =>
      (await table.getByRole("row").locator("td:nth-child(6)").allTextContents()).map((v) => Number(v.replace(/[$,]/g, "")));
    const ascending = await values();
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
    await heading.getByRole("button").click();
    await expect(heading).toHaveAttribute("aria-sort", "descending");
    const descending = await values();
    expect(descending).toEqual([...ascending].reverse());
  });

  test("R-TBL-3: edit from the row", async ({ page }) => {
    await page.goto("/organizations");
    const target = row(page, "Organizations", "Quillon Legal");
    await target.hover();
    await target.getByRole("button", { name: "Edit Quillon Legal" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit organization" });
    await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("Quillon Legal");
    await dialog.getByLabel(/Industry/).fill("Law");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(row(page, "Organizations", "Quillon Legal")).toContainText("Law");
  });

  test("R-PAGE-1: the organization page lists its contacts and deals, each linked", async ({ page, api }) => {
    const orgs = await api.get("/organizations");
    const northwind = orgs.find((o: { name: string }) => o.name === "Northwind Logistics");
    const detail = await api.get(`/organizations/${northwind.id}`);
    await page.goto("/organizations");
    await row(page, "Organizations", "Northwind Logistics").getByText("Northwind Logistics").click();
    await expect(page).toHaveURL(`/organizations/${northwind.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Logistics");
    const contacts = page.getByRole("region", { name: "Contacts" });
    const deals = page.getByRole("region", { name: "Deals" });
    await expect(contacts.getByRole("link")).toHaveCount(detail.contacts.length);
    await expect(deals.getByRole("link")).toHaveCount(detail.deals.length);
    await deals.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/deals\/\d+$/);
    await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
  });

  test("R-DEL-2: deleting asks first, then keeps its contacts and deals with no organization", async ({ page, api }) => {
    const org = await api.post("/organizations", { name: "Short Lived Ltd" });
    const contact = await api.post("/contacts", { name: "Sam Short", organization_id: org.id });
    const deal = await api.post("/deals", { name: "Short deal", value: 100, organization_id: org.id });
    await page.goto("/organizations");
    const target = row(page, "Organizations", "Short Lived Ltd");
    await target.hover();
    await target.getByRole("button", { name: "Delete Short Lived Ltd" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete organization?" });
    await expect(dialog).toContainText("1 contact and 1 deal will be kept, with no organization.");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(row(page, "Organizations", "Short Lived Ltd")).toHaveCount(0);
    expect((await api.get(`/contacts/${contact.id}`)).organization_id).toBeNull();
    expect((await api.get(`/deals/${deal.id}`)).organization_id).toBeNull();
  });

  test("R-PAGE-4: delete from the page goes back to the table", async ({ page, api }) => {
    const org = await api.post("/organizations", { name: "Page Delete Co" });
    await page.goto(`/organizations/${org.id}`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("dialog", { name: "Delete organization?" }).getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/organizations$/);
    await expect(row(page, "Organizations", "Page Delete Co")).toHaveCount(0);
  });
});
