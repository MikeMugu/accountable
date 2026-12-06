import { expect, test } from "./fixtures";

// Headless Chrome hides scrollbars by default, which hides this bug: show them, as a real window does.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const PAGES = ["/", "/pipeline", "/deals", "/contacts", "/organizations", "/deals/1", "/contacts/1", "/organizations/1"];

test("the layout works in a 1024px window, with no sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll, `sideways scroll on ${path}`).toBeLessThanOrEqual(client);
  }
});
