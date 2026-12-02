import { type Page } from "@playwright/test";

import { type Api, dragCard, expect, money, row, test } from "./fixtures";

type Deal = { id: number; name: string; stage: string; value: number; probability: number; contact_id: number | null };

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const card = (page: Page, id: number) => page.getByTestId(`deal-card-${id}`);
const cardNames = (page: Page, stage: string) => column(page, stage).locator(".c-name").allTextContents();

async function deal(api: Api, name: string): Promise<Deal> {
  return (await api.get("/deals")).find((d: Deal) => d.name === name);
}

test.describe("Pipeline", () => {
  test("R-PIPE-3 and R-PIPE-5: dragging to another column changes stage, probability and totals at once", async ({ page, api }) => {
    const before = await api.get("/pipeline");
    const fleet = await deal(api, "Fleet tracking pilot");
    const newCount = before.columns[0].count;
    const negotiation = before.columns[3];
    await page.goto("/pipeline");
    await expect(column(page, "new").getByTestId("column-count")).toHaveText(String(newCount));

    await dragCard(page, card(page, fleet.id), card(page, negotiation.deals[0].id));

    await expect(column(page, "new").getByTestId("column-count")).toHaveText(String(newCount - 1));
    await expect(column(page, "negotiation").getByTestId("column-count")).toHaveText(String(negotiation.count + 1));
    await expect(column(page, "negotiation").getByTestId(`deal-card-${fleet.id}`)).toContainText("60%");
    const expected = before.totals.expected_revenue + Math.round((fleet.value * (60 - fleet.probability)) / 100);
    await expect(page.getByTestId("board-expected")).toHaveText(money(expected));
    await expect(page.getByTestId("board-open-value")).toHaveText(money(before.totals.open_value));

    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Deals" }).click();
    await expect(row(page, "Deals", "Fleet tracking pilot")).toContainText("Negotiation");
    await expect(row(page, "Deals", "Fleet tracking pilot")).toContainText("60%");
  });

  test("R-PIPE-4: a card dropped lower in its own column stays there after a refresh", async ({ page }) => {
    await page.goto("/pipeline");
    const names = await cardNames(page, "proposal");
    expect(names.length).toBeGreaterThan(2);
    const cards = column(page, "proposal").getByTestId(/deal-card-/);
    await dragCard(page, cards.first(), cards.last(), { x: 0.5, y: 0.85 });
    const moved = [...names.slice(1), names[0]];
    await expect.poll(() => cardNames(page, "proposal")).toEqual(moved);
    await page.reload();
    await expect.poll(() => cardNames(page, "proposal")).toEqual(moved);
  });

  test("R-PIPE-9: cards can be moved with the keyboard", async ({ page, api }) => {
    const qualified = (await api.get("/pipeline")).columns[1].deals[0];
    await page.goto("/pipeline");
    const target = card(page, qualified.id);
    await target.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    // The card makes its way into the next column before it's dropped there.
    await expect(column(page, "proposal").getByTestId(`deal-card-${qualified.id}`)).toBeVisible();
    await page.keyboard.press("Space");
    await expect.poll(async () => (await api.get(`/deals/${qualified.id}`)).stage).toBe("proposal");
  });

  test("R-PIPE-7: add a deal straight into a column", async ({ page }) => {
    await page.goto("/pipeline");
    await page.getByRole("button", { name: "Add deal to Qualified" }).click();
    const dialog = page.getByRole("dialog", { name: "Add deal" });
    await expect(dialog.getByLabel("Stage")).toHaveValue("qualified");
    await expect(dialog.getByLabel(/Probability/)).toHaveValue("10");
    await dialog.getByLabel("Name", { exact: true }).fill("Column-added deal");
    await dialog.getByLabel(/Value/).fill("4000");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(column(page, "qualified")).toContainText("Column-added deal");
  });

  test("R-PIPE-8: clicking a card opens the deal", async ({ page }) => {
    await page.goto("/pipeline");
    await column(page, "proposal").getByText("ERP integration").click();
    await expect(page).toHaveURL(/\/deals\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ERP integration");
  });

  test("R-STG-4 and R-STG-7: winning makes the contact a customer, and moving it back reverts them", async ({ page, api }) => {
    const deals: Deal[] = await api.get("/deals");
    const contacts = await api.get("/contacts");
    const candidate = deals.find((d) => {
      const c = contacts.find((x: { id: number }) => x.id === d.contact_id);
      const otherWin = deals.some((o) => o.contact_id === d.contact_id && o.stage === "won");
      return d.stage === "new" && c && c.status !== "customer" && !otherWin;
    })!;
    const contact = contacts.find((c: { id: number }) => c.id === candidate.contact_id);
    const won = (await api.get("/pipeline")).columns[4];

    await page.goto("/pipeline");
    await dragCard(page, card(page, candidate.id), card(page, won.deals[0].id));
    await expect(column(page, "won").getByTestId(`deal-card-${candidate.id}`)).toBeVisible();
    await expect.poll(async () => (await api.get(`/contacts/${contact.id}`)).status).toBe("customer");

    await page.goto(`/contacts/${contact.id}`);
    await expect(page.getByRole("heading", { level: 1 }).locator("..")).toContainText("Customer");
    await expect(page.getByRole("region", { name: "Timeline" })).toContainText(`Became a customer (deal: ${candidate.name})`);

    await page.goto(`/deals/${candidate.id}`);
    await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Moved from New to Won");

    await page.goto("/pipeline");
    await dragCard(page, card(page, candidate.id), column(page, "new").getByTestId(/deal-card-/).first());
    await expect(column(page, "new").getByTestId(`deal-card-${candidate.id}`)).toBeVisible();
    await expect.poll(async () => (await api.get(`/contacts/${contact.id}`)).status).toBe(contact.status);
    await page.goto(`/contacts/${contact.id}`);
    await expect(page.getByRole("region", { name: "Timeline" })).toContainText(`No longer a customer (deal reopened: ${candidate.name})`);
  });

  test("R-PIPE-1: Won and Lost show only the last 90 days; older deals stay in the table", async ({ page, api }) => {
    const pipeline = await api.get("/pipeline");
    const all: (Deal & { close_date: string })[] = await api.get("/deals");
    const onBoard = new Set(pipeline.columns.flatMap((c: { deals: Deal[] }) => c.deals.map((d) => d.id)));
    const hidden = all.filter((d) => ["won", "lost"].includes(d.stage) && !onBoard.has(d.id));
    expect(hidden.length).toBeGreaterThan(0);
    await page.goto("/pipeline");
    await expect(page.getByText("Closed · last 90 days")).toBeVisible();
    await expect(column(page, "won").getByTestId(/deal-card-/)).toHaveCount(pipeline.columns[4].count);
    await expect(column(page, "lost").getByTestId(/deal-card-/)).toHaveCount(pipeline.columns[5].count);
    for (const d of hidden) await expect(page.getByTestId(`deal-card-${d.id}`)).toHaveCount(0);
    await page.goto("/deals");
    await expect(row(page, "Deals", hidden[0]!.name)).toBeVisible();
  });

  test("R-PIPE-2 and R-STG-6: cards show value, organization and probability, and late deals stand out", async ({ page, api }) => {
    const late = (await api.get("/deals")).filter((d: { is_late: boolean }) => d.is_late);
    await page.goto("/pipeline");
    for (const d of late) await expect(card(page, d.id)).toContainText("Late");
    const erp = card(page, (await deal(api, "ERP integration")).id);
    await expect(erp).toContainText("$64k");
    await expect(erp).toContainText("Kestrel Manufacturing");
    await expect(erp).toContainText("35%");
  });
});
