import { expect, test } from "./fixtures";

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test.describe("Activities and timelines", () => {
  test("R-ACT-1 and R-ACT-3: log from a deal, linked to a contact, and it shows in both timelines", async ({ page, api }) => {
    const deal = (await api.get("/deals")).find((d: { name: string }) => d.name === "Patient portal");
    const contact = (await api.get("/contacts")).find((c: { name: string }) => c.name === "Hugo Laurent");
    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog", { name: "Log activity" });
    // The deal is filled in, and its main contact is suggested.
    await expect(dialog.getByLabel("Deal")).toHaveValue(String(deal.id));
    await expect(dialog.getByLabel("Contact")).toHaveValue(String(deal.contact_id));
    await dialog.getByLabel("Type").selectOption("call");
    await dialog.getByLabel("Contact").selectOption(String(contact.id));
    await dialog.getByLabel("Description").fill("Walked Hugo through the portal demo");
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(dialog).toBeHidden();

    const dealTimeline = page.getByRole("region", { name: "Timeline" });
    await expect(dealTimeline.getByTestId("timeline-entry").first()).toContainText("Walked Hugo through the portal demo");
    await dealTimeline.getByRole("link", { name: "Hugo Laurent" }).first().click();
    await expect(page).toHaveURL(`/contacts/${contact.id}`);
    const contactTimeline = page.getByRole("region", { name: "Timeline" });
    await expect(contactTimeline.getByTestId("timeline-entry").first()).toContainText("Walked Hugo through the portal demo");
    await expect(contactTimeline.getByTestId("timeline-entry").first().getByRole("link", { name: "Patient portal" })).toBeVisible();
  });

  test("R-ACT-4: edit and delete an activity from a timeline; system entries can't be changed", async ({ page, api }) => {
    const contact = await api.post("/contacts", { name: "Eddie Edit" });
    const deal = await api.post("/deals", { name: "Edit deal", value: 10, contact_id: contact.id });
    await api.post(`/deals/${deal.id}/move`, { stage: "qualified", position: 0 });
    await api.post("/activities", { type: "note", description: "First draft", occurred_at: "2026-11-01T10:00:00Z", contact_id: contact.id, deal_id: deal.id });
    await page.goto(`/deals/${deal.id}`);
    const timeline = page.getByRole("region", { name: "Timeline" });
    const system = timeline.getByTestId("timeline-entry").filter({ hasText: "Moved from New to Qualified" });
    await expect(system).toBeVisible();
    await expect(system.getByRole("button")).toHaveCount(0);

    const entry = timeline.getByTestId("timeline-entry").filter({ hasText: "First draft" });
    await entry.hover();
    await entry.getByRole("button", { name: "Edit activity: First draft" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit activity" });
    await expect(dialog.getByLabel("Description")).toHaveValue("First draft");
    await dialog.getByLabel("Description").fill("Second draft");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(timeline).toContainText("Second draft");

    const edited = timeline.getByTestId("timeline-entry").filter({ hasText: "Second draft" });
    await edited.hover();
    await edited.getByRole("button", { name: "Delete activity: Second draft" }).click();
    await page.getByRole("dialog", { name: "Delete activity?" }).getByRole("button", { name: "Delete" }).click();
    await expect(timeline).not.toContainText("Second draft");
    await page.goto(`/contacts/${contact.id}`);
    await expect(page.getByRole("region", { name: "Timeline" })).not.toContainText("Second draft");
  });

  test("R-ACT-5: a follow-up shows on the dashboard until it's marked done", async ({ page, api }) => {
    const contact = (await api.get("/contacts")).find((c: { name: string }) => c.name === "Maya Patel");
    await page.goto(`/contacts/${contact.id}`);
    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog", { name: "Log activity" });
    await expect(dialog.getByLabel("Contact")).toHaveValue(String(contact.id));
    await dialog.getByLabel("Description").fill("Send Maya the signed order form");
    await dialog.getByLabel(/Follow-up date/).fill(tomorrow());
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Follow up");

    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
    const followUps = page.getByRole("complementary", { name: "Your follow-ups" });
    const item = followUps.getByTestId("follow-up").filter({ hasText: "Send Maya the signed order form" });
    await expect(item).toContainText("Tomorrow");
    await expect(item.getByRole("link", { name: "Maya Patel" })).toBeVisible();
    await item.getByRole("checkbox", { name: /Mark done/ }).check();
    await expect(item).toHaveCount(0);
    await page.goto(`/contacts/${contact.id}`);
    await expect(page.getByRole("region", { name: "Timeline" }).getByRole("button", { name: "Mark not done" })).toBeVisible();
  });

  test("R-ACT-5: an overdue follow-up can be marked done from the timeline", async ({ page, api }) => {
    const contact = await api.post("/contacts", { name: "Olive Overdue" });
    await api.post("/activities", { type: "email", description: "Chase Olive", occurred_at: "2026-01-01T10:00:00Z", follow_up_date: "2026-01-05", contact_id: contact.id });
    await page.goto(`/contacts/${contact.id}`);
    const timeline = page.getByRole("region", { name: "Timeline" });
    await expect(timeline.getByText(/^Overdue,/)).toBeVisible();
    await timeline.getByRole("button", { name: "Mark done" }).click();
    await expect(timeline.getByRole("button", { name: "Mark not done" })).toBeVisible();
    await expect(timeline.getByText(/^Overdue,/)).toHaveCount(0);
  });
});
