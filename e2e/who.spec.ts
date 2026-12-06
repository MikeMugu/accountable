import { expect, row, SECOND_USER, signInAs, test } from "./fixtures";

test.describe("Who added it", () => {
  test("R-WHO-2, R-WHO-3: a contact and an activity show who added and who changed them", async ({ page }) => {
    // Test User adds a contact, then logs an activity on it.
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).click();
    const add = page.getByRole("dialog", { name: "Add contact" });
    await add.getByLabel("Name", { exact: true }).fill("Wren Abernathy");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("Wren");
    await row(page, "Contacts", "Wren Abernathy").getByText("Wren Abernathy").click();
    await expect(page).toHaveURL(/\/contacts\/\d+$/);

    const details = page.getByRole("region", { name: "Details" });
    await expect(details).toContainText("Added by Test User");
    await expect(details).not.toContainText("Last changed by");

    await page.getByRole("button", { name: "Log activity" }).click();
    const log = page.getByRole("dialog", { name: "Log activity" });
    await log.getByLabel("Description").fill("Intro call");
    await log.getByRole("button", { name: "Log activity" }).click();
    await expect(log).toBeHidden();
    const entry = page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry").first();
    await expect(entry).toContainText("Intro call");
    await expect(entry).toContainText("Test User");

    // Second User signs in on the same browser and edits the contact.
    const address = page.url();
    await page.evaluate(() => localStorage.removeItem("accountable-auth"));
    await page.goto(address);
    await signInAs(page, SECOND_USER);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const edit = page.getByRole("dialog", { name: "Edit contact" });
    await edit.getByLabel("Job title").fill("Head of Operations");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await expect(details).toContainText("Added by Test User");
    await expect(details).toContainText("Last changed by Second User");
  });

  test("R-WHO-5: sample records show Sample data", async ({ page }) => {
    await page.goto("/organizations/1");
    await expect(page.getByRole("region", { name: "Details" })).toContainText("Added by Sample data");
  });
});
