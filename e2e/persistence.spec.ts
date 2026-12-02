import { expect, row, test } from "./fixtures";

test("R-RUN-5: changes survive a page reload", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name", { exact: true }).fill("Kept After Reload");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Organizations", "Kept After Reload")).toBeVisible();

  await page.goto("/contacts");
  const target = row(page, "Contacts", "Avery Brooks");
  await target.hover();
  await target.getByRole("button", { name: "Edit Avery Brooks" }).click();
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await edit.getByLabel(/Phone/).fill("+1 (555) 000-1234");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await expect(row(page, "Contacts", "Avery Brooks")).toContainText("+1 (555) 000-1234");
  await page.goto("/organizations");
  await page.reload();
  await expect(row(page, "Organizations", "Kept After Reload")).toBeVisible();
});
