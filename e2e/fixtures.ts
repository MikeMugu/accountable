/**
 * Shared end-to-end fixtures:
 * - the database is reseeded before every test, so tests don't depend on each other;
 * - a test fails if the page logs a console error, throws, or requests anything off this machine.
 */
import { type APIRequestContext, test as base, expect, type Locator, type Page } from "@playwright/test";

export { expect };

type Fixtures = { api: Api };

export const test = base.extend<Fixtures>({
  page: async ({ page, request }, use) => {
    const reset = await request.post("/api/test/reset");
    expect(reset.ok(), "reset the test database").toBeTruthy();

    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console.error: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(url.hostname)) {
        problems.push(`request off this machine: ${req.url()}`);
      }
    });
    await use(page);
    expect(problems, "console errors, page errors and outside requests").toEqual([]);
  },
  api: async ({ request }, use) => {
    await use(new Api(request));
  },
});

/** Reads and writes through the API, to set up a test or check what the screen shows. */
export class Api {
  constructor(private request: APIRequestContext) {}

  async get<T = any>(path: string): Promise<T> {
    const response = await this.request.get(`/api${path}`);
    expect(response.ok(), `GET ${path}`).toBeTruthy();
    return response.json();
  }

  async post<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.post(`/api${path}`, { data: body });
    expect(response.ok(), `POST ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async patch<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.patch(`/api${path}`, { data: body });
    expect(response.ok(), `PATCH ${path}`).toBeTruthy();
    return response.json();
  }
}

/** Short money as the app shows it on cards and charts. */
export function shortMoney(value: number): string {
  const abs = Math.abs(value);
  const one = (v: number) => v.toFixed(1).replace(/\.0$/, "");
  if (abs < 1000) return `$${Math.round(abs)}`;
  if (abs < 10_000) return `$${one(abs / 1000)}k`;
  const k = Math.round(abs / 1000);
  return k < 1000 ? `$${k}k` : `$${one(abs / 1_000_000)}M`;
}

export function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

/**
 * Drag with real mouse steps: dnd-kit ignores the synthetic events `dragTo` sends.
 * `where` is the point inside the target to drop on, as fractions of its box.
 */
export async function dragCard(page: Page, card: Locator, target: Locator, where = { x: 0.5, y: 0.5 }) {
  const from = (await card.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 });
  const to = (await target.boundingBox())!;
  await page.mouse.move(to.x + to.width * where.x, to.y + to.height * where.y, { steps: 20 });
  // The other cards slide into their new places while a card is dragged, and the target itself
  // may slide away from the pointer (into the gap the dragged card left). Don't follow it, which
  // would put the pointer back over the card before it: hold still until the board settles, then drop.
  await settledBox(page, target);
  await page.mouse.up();
}

/** The element's box once it has stayed put for a few frames. */
async function settledBox(page: Page, target: Locator) {
  let box = (await target.boundingBox())!;
  for (let stable = 0, tries = 0; stable < 3 && tries < 40; tries++) {
    await page.waitForTimeout(16);
    const next = (await target.boundingBox())!;
    stable = next.x === box.x && next.y === box.y ? stable + 1 : 0;
    box = next;
  }
  return box;
}

/** A table row by the text it contains. */
export function row(page: Page, table: string, text: string): Locator {
  return page.getByRole("table", { name: table }).getByRole("row").filter({ hasText: text });
}
