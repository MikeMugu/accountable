import { expect, SECOND_USER, signInAs, test, TEST_USER } from "./fixtures";

const ROUTES = ["/", "/pipeline", "/deals", "/deals/1", "/contacts", "/contacts/1", "/organizations", "/organizations/1"];

test.describe("Signing in", () => {
  test("R-AUTH-1, R-AUTH-4: signed out, every page shows the sign-in screen and the API refuses", async ({ signedOut, request }) => {
    for (const route of ROUTES) {
      await signedOut.goto(route);
      await expect(signedOut.getByRole("heading", { name: "Sign in" })).toBeVisible();
      await expect(signedOut.getByLabel("Email")).toBeFocused();
      expect(new URL(signedOut.url()).pathname).toBe(route);
      await expect(signedOut.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    }
    for (const path of ["/api/deals", "/api/dashboard", "/api/me"]) {
      expect((await request.get(path)).status(), path).toBe(401);
    }
  });

  test.describe("with a wrong password", () => {
    // The stand-in answers 400, which Chrome logs as a failed resource.
    test.use({ allowedErrors: [/status of 400/] });

    test("R-AUTH-2: gets a message, and the password is cleared", async ({ signedOut }) => {
      await signedOut.goto("/");
      await signedOut.getByLabel("Email").fill("nobody@example.com");
      await signedOut.getByLabel("Password").fill("not-it");
      await signedOut.getByRole("button", { name: "Sign in" }).click();
      await expect(signedOut.getByRole("alert")).toHaveText("That email and password don't match.");
      await expect(signedOut.getByLabel("Password")).toHaveValue("");
      await expect(signedOut.getByLabel("Email")).toHaveValue("nobody@example.com");
    });
  });

  test("R-AUTH-1: signing in on a deal's address opens that deal", async ({ signedOut }) => {
    await signedOut.goto("/deals/3");
    await signInAs(signedOut, SECOND_USER);
    await expect(signedOut).toHaveURL(/\/deals\/3$/);
    await expect(signedOut.getByRole("region", { name: "Details" })).toBeVisible();
  });

  test("R-AUTH-3: the sign-in lasts after a reload", async ({ signedOut }) => {
    await signedOut.goto("/contacts");
    await signInAs(signedOut, TEST_USER);
    await expect(signedOut.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await signedOut.reload();
    await expect(signedOut.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await expect(signedOut.getByRole("heading", { name: "Sign in" })).toHaveCount(0);
  });

  test("R-AUTH-6: Sign out shows the sign-in screen, and Back shows no data", async ({ page }) => {
    await page.goto("/deals");
    await expect(page.getByRole("table", { name: "Deals" })).toContainText("ERP integration");
    await page.goto("/deals/1");
    await expect(page.getByRole("region", { name: "Details" })).toBeVisible();

    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menu")).toContainText("Test User");
    await expect(page.getByRole("menu")).toContainText("test.user@example.com");
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/deals$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("ERP integration")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("accountable-auth"))).toBeNull();
  });
});
