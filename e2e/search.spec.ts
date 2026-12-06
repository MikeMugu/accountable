import { expect, test } from "./fixtures";

const field = (page: import("@playwright/test").Page) => page.getByRole("combobox", { name: "Search everything" });

test.describe("Search", () => {
  test("R-SRCH-1, R-SRCH-2: part of a name in mixed case finds an organization, a contact and a deal", async ({ page }) => {
    await page.goto("/");
    const results = page.getByRole("listbox", { name: "Search results" });
    for (const [typed, group, name] of [
      ["nORTHwind", "Organizations", "Northwind Logistics"],
      ["RAMAN", "Contacts", "Priya Raman"],
      ["atient PO", "Deals", "Patient portal"],
    ]) {
      await field(page).fill(typed);
      await expect(results.getByRole("group", { name: group }).getByRole("option", { name: new RegExp(name) })).toBeVisible();
    }
  });

  test("R-SRCH-4: the arrow keys and Enter open a contact's page", async ({ page }) => {
    await page.goto("/pipeline");
    await field(page).fill("priya");
    const option = page.getByRole("option", { name: /Priya Raman/ });
    await expect(option).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(option).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/contacts\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Priya Raman");
    await expect(field(page)).toHaveValue("");
    await expect(page.getByRole("listbox", { name: "Search results" })).toHaveCount(0);
  });

  test("R-SRCH-4: clicking a deal opens its page", async ({ page }) => {
    await page.goto("/contacts");
    await field(page).fill("warehouse");
    await page.getByRole("group", { name: "Deals" }).getByRole("option", { name: /Warehouse sensors/ }).click();
    await expect(page).toHaveURL(/\/deals\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Warehouse sensors");
  });

  test("R-SRCH-6: says when nothing matches", async ({ page }) => {
    await page.goto("/");
    await field(page).fill("zzqx");
    await expect(page.getByRole("listbox", { name: "Search results" })).toHaveText("No matches for “zzqx”.");
  });
});
