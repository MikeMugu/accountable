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
    // The top bar fits, with the initials button a whole 32px circle inside the window.
    const bar = await page.locator(".topbar").evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(bar.scroll, `top bar overflows on ${path}`).toBeLessThanOrEqual(bar.client);
    const account = (await page.getByRole("button", { name: "Account menu" }).boundingBox())!;
    expect(account.x + account.width, `initials button off screen on ${path}`).toBeLessThanOrEqual(client);
    expect([account.width, account.height], `initials button squashed on ${path}`).toEqual([32, 32]);
  }

  // The search dropdown opens inside the window too.
  await page.getByRole("combobox", { name: "Search everything" }).fill("an");
  const results = page.getByRole("listbox", { name: "Search results" });
  await expect(results.getByRole("option").first()).toBeVisible();
  const panel = (await results.boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
});

test("the sign-in screen works in a 1024px window, with no sideways scrolling", async ({ signedOut }) => {
  await signedOut.setViewportSize({ width: 1024, height: 768 });
  await signedOut.goto("/");
  await expect(signedOut.getByRole("heading", { name: "Sign in" })).toBeVisible();
  const { scroll, client } = await signedOut.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
});
