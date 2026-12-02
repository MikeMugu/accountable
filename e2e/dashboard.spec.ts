import { expect, money, shortMoney, test } from "./fixtures";

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test.describe("Dashboard", () => {
  test("R-DASH-2 to R-DASH-5: the line chart, bar chart, funnel and pipeline visual render", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("revenue-chart").locator("svg path.recharts-area-curve")).toBeVisible();
    await expect(page.getByTestId("won-lost-chart").locator(".recharts-bar-rectangle").first()).toBeVisible();
    await expect(page.getByTestId("revenue-chart").locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);
    for (const stage of ["new", "qualified", "proposal", "negotiation"]) await expect(page.getByTestId(`funnel-${stage}`)).toBeVisible();
    await expect(page.getByTestId("pipeline-visual").locator(".recharts-pie-sector").first()).toBeVisible();
  });

  test("R-DASH-1: the headline figures match the data", async ({ page, api }) => {
    const { kpis, funnel, pipeline } = await api.get("/dashboard");
    await page.goto("/");
    await expect(page.getByTestId("kpi-expected")).toContainText(money(kpis.expected_revenue));
    await expect(page.getByTestId("kpi-expected")).toContainText(`from ${kpis.open_count} open deals`);
    await expect(page.getByTestId("kpi-open")).toContainText(money(kpis.open_value));
    await expect(page.getByTestId("kpi-open")).toContainText(`${kpis.late_count} deals running late`);
    await expect(page.getByTestId("kpi-won-value")).toContainText(money(kpis.won_value_this_month));
    await expect(page.getByTestId("kpi-won-count")).toContainText(String(kpis.won_count_this_month));
    await expect(page.getByTestId("kpi-won-count")).toContainText(`${kpis.overdue_follow_ups} follow-ups overdue`);
    await expect(page.getByTestId("overdue-count")).toHaveText(String(kpis.overdue_follow_ups));
    await expect(page.getByTestId("funnel-new")).toContainText(shortMoney(funnel[0].value));
    const open = pipeline.reduce((sum: number, s: { value: number }) => sum + s.value, 0);
    await expect(page.getByTestId("pipeline-visual")).toContainText(shortMoney(open));
  });

  test("R-DASH-5: the pipeline visual goes to the pipeline", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("pipeline-visual").click();
    await expect(page).toHaveURL(/\/pipeline$/);
  });

  test("R-DASH-6 and R-DASH-7: follow-ups and recent activity link to their records", async ({ page, api }) => {
    const { follow_ups, recent } = await api.get("/dashboard");
    await page.goto("/");
    const panel = page.getByRole("complementary", { name: "Your follow-ups" });
    await expect(panel.getByTestId("follow-up")).toHaveCount(follow_ups.overdue.length + follow_ups.upcoming.length);
    await expect(panel.getByTestId("follow-up").first()).toContainText(follow_ups.overdue[0].description);
    await expect(panel.getByTestId("follow-up").first()).toContainText("d late");
    await expect(page.getByTestId("recent-entry")).toHaveCount(recent.length);
    await page.getByTestId("recent-entry").first().getByRole("link").click();
    await expect(page).toHaveURL(/\/(deals|contacts)\/\d+$/);
  });

  test("R-DASH-9: winning a deal updates won this month, and a new follow-up appears", async ({ page, api }) => {
    const before = (await api.get("/dashboard")).kpis;
    const deal = (await api.get("/deals")).find((d: { name: string }) => d.name === "Annual support plan");
    const contact = (await api.get("/contacts"))[0];
    await page.goto("/");
    await expect(page.getByTestId("kpi-won-value")).toContainText(money(before.won_value_this_month));

    await api.post(`/deals/${deal.id}/move`, { stage: "won", position: 0 });
    await api.post("/activities", {
      type: "call",
      description: "Call back about the renewal",
      occurred_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      follow_up_date: inDays(3),
      contact_id: contact.id,
    });
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pipeline" }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByTestId("kpi-won-value")).toContainText(money(before.won_value_this_month + deal.value));
    await expect(page.getByTestId("kpi-won-count")).toContainText(String(before.won_count_this_month + 1));
    await expect(page.getByRole("complementary", { name: "Your follow-ups" })).toContainText("Call back about the renewal");
    await expect(page.getByTestId("recent-entry").first()).toContainText(/Call back about the renewal|Moved from New to Won|Became a customer/);
  });
});
