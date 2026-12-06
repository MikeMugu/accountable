import type { Locator, Page } from "@playwright/test";

import { expect, row, test } from "./fixtures";

/** What a token resolves to right now, as a computed background color (e.g. "rgb(4, 35, 46)"). */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, name);
}

const background = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);
const mode = (page: Page) => page.locator("html").getAttribute("data-theme");
const accountMenu = (page: Page) => page.getByRole("button", { name: "Account menu" });

/** Pick Light, Dark or System in the user menu (R-THEME-2). */
async function pick(page: Page, theme: "Light" | "Dark" | "System") {
  await accountMenu(page).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toBeHidden();
}

/** The theme ticked in the user menu. */
async function ticked(page: Page): Promise<string> {
  await accountMenu(page).click();
  const checked = page.getByRole("menuitemradio", { checked: true });
  const name = (await checked.textContent()) ?? "";
  await page.keyboard.press("Escape");
  return name;
}

test.describe("Light and dark mode", () => {
  test("R-THEME-1 to R-THEME-3, R-THEME-5: Dark in the menu at once, kept after a reload and on another page, then Light", async ({ page }) => {
    // R-THEME-1: a fresh browser opens in light mode.
    await page.goto("/");
    await expect(page.getByTestId("revenue-chart")).toBeVisible();
    expect(await mode(page)).toBeNull();
    const lightPage = await token(page, "--page");
    const lightPanel = await token(page, "--panel");
    expect(lightPage).toBe("rgb(240, 244, 245)");
    expect(await background(page.locator("body"))).toBe(lightPage);
    expect(await ticked(page)).toBe("Light");

    // R-THEME-2, R-THEME-5: Dark turns the page and panels dark at once, with no reload.
    await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));
    await pick(page, "Dark");
    expect(await mode(page)).toBe("dark");
    const darkPage = await token(page, "--page");
    const darkPanel = await token(page, "--panel");
    expect(darkPage).not.toBe(lightPage);
    expect(darkPanel).not.toBe(lightPanel);
    expect(await background(page.locator("body"))).toBe(darkPage);
    expect(await background(page.locator(".topbar"))).toBe(darkPanel);
    expect(await background(page.getByRole("region", { name: "Headline figures" }).locator(".k").nth(1))).toBe(darkPanel);
    expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);

    // R-THEME-3: still dark after a reload.
    await page.reload();
    await expect(page.getByTestId("revenue-chart")).toBeVisible();
    expect(await mode(page)).toBe("dark");
    expect(await background(page.locator("body"))).toBe(darkPage);
    expect(await ticked(page)).toBe("Dark");

    // R-THEME-5: the pipeline is dark too; its solid column headers keep their brand fill.
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pipeline" }).click();
    const firstCard = page.getByTestId("column-new").locator(".card").first();
    await expect(firstCard).toBeVisible();
    expect(await background(page.locator("body"))).toBe(darkPage);
    expect(await background(page.locator(".summary"))).toBe(darkPanel);
    expect(await background(firstCard)).toBe(darkPanel);
    expect(await background(page.locator(".col-h.h-new"))).toBe(await token(page, "--sea-green"));

    // Light switches back, and that is kept too.
    await pick(page, "Light");
    expect(await mode(page)).toBeNull();
    expect(await background(page.locator("body"))).toBe(lightPage);
    await page.reload();
    await expect(page.getByTestId("column-new")).toBeVisible();
    expect(await mode(page)).toBeNull();
    expect(await background(firstCard)).toBe(lightPanel);
  });

  test("R-THEME-4: the saved mode is applied before the app's code runs, System included", async ({ page }) => {
    await page.goto("/");
    await pick(page, "Dark");
    const darkPage = await token(page, "--page");

    // Hold back the app's code: its module script only loads the stylesheets, as a <link> would
    // in a build. Only index.html's inline script can set the mode.
    const stylesOnly = 'import "/src/theme/tokens.css"; import "/src/theme/global.css";';
    // Vite may add a ?t= stamp to the entry after a file changes, so match any query too.
    await page.route(/\/src\/main\.tsx(\?.*)?$/, (route) => route.fulfill({ contentType: "text/javascript", body: stylesOnly }));
    await page.reload();
    await expect(page.locator("body")).toHaveCSS("background-color", darkPage);
    await expect(page.locator("#root")).toBeEmpty();
    expect(await mode(page)).toBe("dark");

    // A saved System on a device set to dark is dark before the app runs too.
    await page.evaluate((key) => localStorage.setItem(key, "system"), "accountable-theme");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(page.locator("body")).toHaveCSS("background-color", darkPage);
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    expect(await mode(page)).toBeNull();
  });

  test("R-THEME-7: System follows the device's setting as it changes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.getByTestId("revenue-chart")).toBeVisible();
    await pick(page, "System");
    expect(await mode(page)).toBeNull();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");

    // Kept after a reload, and still following.
    await page.reload();
    expect(await ticked(page)).toBe("System");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Picking Light stops following the device.
    await pick(page, "Light");
    expect(await mode(page)).toBeNull();
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await mode(page)).toBeNull();
  });

  test("R-THEME-3, R-THEME-5: the mode is kept on the sign-in screen after signing out", async ({ page }) => {
    await page.goto("/");
    await pick(page, "Dark");
    const darkPage = await token(page, "--page");
    const darkPanel = await token(page, "--panel");
    await accountMenu(page).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(await mode(page)).toBe("dark");
    expect(await background(page.locator("body"))).toBe(darkPage);
    expect(await background(page.locator(".signin-panel"))).toBe(darkPanel);
  });

  test("R-THEME-5: form and delete dialogs open on the dark panel", async ({ page }) => {
    await page.goto("/organizations");
    await pick(page, "Dark");
    const darkPanel = await token(page, "--panel");
    expect(darkPanel).toBe("rgb(0, 0, 0)");

    await page.getByRole("button", { name: "Add organization" }).click();
    const form = page.getByRole("dialog", { name: "Add organization" });
    await expect(form).toBeVisible();
    expect(await background(form)).toBe(darkPanel);
    await form.getByRole("button", { name: "Cancel" }).click();
    await expect(form).toBeHidden();

    const target = row(page, "Organizations", "Quillon Legal");
    await target.hover();
    await target.getByRole("button", { name: "Delete Quillon Legal" }).click();
    const confirm = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await expect(confirm).toBeVisible();
    expect(await background(confirm)).toBe(darkPanel);
  });
});
