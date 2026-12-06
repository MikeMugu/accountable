/** Signs in once as Test User through the sign-in screen, and saves the session for the other tests. */
import { expect, test as setup } from "@playwright/test";

import { SIGNED_IN, signInAs, TEST_USER } from "./fixtures";

setup("sign in as Test User through the screen", async ({ page, request }) => {
  expect((await request.post("/api/test/reset")).ok()).toBeTruthy();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signInAs(page, TEST_USER);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
  await page.context().storageState({ path: SIGNED_IN });
});
