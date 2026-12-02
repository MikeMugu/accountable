import { expect, test } from "./fixtures";

const REQUIRED = "This field is required";

test.describe("R-REC-1: forms refuse to save and say why", () => {
  test("an organization needs a name", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    const dialog = page.getByRole("dialog", { name: "Add organization" });
    await dialog.getByRole("button", { name: "Save" }).click();
    const name = dialog.getByLabel("Name", { exact: true });
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(REQUIRED);
    await expect(name).toBeFocused();
    await expect(dialog).toBeVisible();
  });

  test("R-REC-2: a contact needs a name and a valid email", async ({ page }) => {
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).click();
    const dialog = page.getByRole("dialog", { name: "Add contact" });
    await dialog.getByLabel(/Email/).fill("ada@example");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByLabel("Name", { exact: true })).toHaveAccessibleDescription(REQUIRED);
    await expect(dialog.getByLabel(/Email/)).toHaveAccessibleDescription("Enter a valid email address, like name@company.com");
    await dialog.getByLabel("Name", { exact: true }).fill("Ada");
    await dialog.getByLabel(/Email/).fill("ada@example.com");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  });

  test("a deal needs a name and a whole-number value", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Add deal" });
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByLabel("Name", { exact: true })).toHaveAccessibleDescription(REQUIRED);
    await expect(dialog.getByLabel(/Value/)).toHaveAccessibleDescription(REQUIRED);
    await dialog.getByLabel(/Value/).fill("12.5");
    await dialog.getByLabel(/Probability/).fill("120");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByLabel(/Value/)).toHaveAccessibleDescription("Enter a whole number, 0 or more");
    await expect(dialog.getByLabel(/Probability/)).toHaveAccessibleDescription("Must be 100 or less");
  });

  test("an activity needs a contact or a deal", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog", { name: "Log activity" });
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(dialog.getByLabel("Description")).toHaveAccessibleDescription(REQUIRED);
    await expect(dialog.getByLabel("Contact")).toHaveAccessibleDescription("Choose a contact or a deal, or both");
  });
});
