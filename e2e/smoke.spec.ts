import { expect, test } from "./fixtures";

test("R-RUN-1: the app opens on the dashboard with the sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
  await expect(page.getByRole("region", { name: "Headline figures" })).toBeVisible();
  await expect(page.getByTestId("recent-entry").first()).toBeVisible();
});

test("R-RUN-2: every nav item opens its page with data, and nothing loads from outside", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const pages: [string, RegExp, () => Promise<void>][] = [
    ["Pipeline", /\/pipeline$/, () => expect(page.getByTestId("column-new").getByRole("button").first()).toBeVisible()],
    ["Deals", /\/deals$/, () => expect(page.getByRole("table", { name: "Deals" }).getByRole("row")).toHaveCount(31)],
    ["Contacts", /\/contacts$/, () => expect(page.getByRole("table", { name: "Contacts" }).getByRole("row")).toHaveCount(41)],
    ["Organizations", /\/organizations$/, () => expect(page.getByRole("table", { name: "Organizations" }).getByRole("row")).toHaveCount(16)],
    ["Dashboard", /\/$/, () => expect(page.getByTestId("revenue-chart")).toBeVisible()],
  ];
  for (const [label, url, check] of pages) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check();
  }
});

test("Ctrl+K focuses the search from any page and finds a record", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("column-new")).toBeVisible();
  await page.keyboard.press("Control+K");
  const search = page.getByRole("combobox", { name: "Search everything" });
  await expect(search).toBeFocused();
  await search.fill("ERP integration");
  await expect(page.getByRole("option", { name: /ERP integration/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ERP integration");
});
