/**
 * Shared end-to-end fixtures:
 * - every test starts signed in as Test User (saved by auth.setup.ts), unless it uses `signedOut`;
 * - the database is reseeded before every test, so tests don't depend on each other;
 * - a test fails if the page logs a console error, throws, or requests anything off this machine,
 *   so nothing ever reaches Supabase. A test that expects a failed request lists it in
 *   `allowedErrors`.
 */
import fs from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";

export { expect };

/** Test User's saved session. Same path as in playwright.config.ts. */
export const SIGNED_IN = "test-results/.auth/user.json";

export const TEST_USER = { name: "Test User", email: "test.user@example.com" };
export const SECOND_USER = { name: "Second User", email: "second.user@example.com" };

type Fixtures = { api: Api; signedOut: Page; allowedErrors: RegExp[] };

/** Fail the test on console errors, page errors and requests off this machine. */
function watch(page: Page, allowed: RegExp[]): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && !allowed.some((pattern) => pattern.test(text))) {
      problems.push(`console.error: ${text}`);
    }
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(url.hostname)) {
      problems.push(`request off this machine: ${req.url()}`);
    }
  });
  return problems;
}

async function resetDatabase(request: APIRequestContext) {
  const reset = await request.post("/api/test/reset");
  expect(reset.ok(), "reset the test database").toBeTruthy();
}

export const test = base.extend<Fixtures>({
  allowedErrors: [[], { option: true }],
  page: async ({ page, request, allowedErrors }, use) => {
    await resetDatabase(request);
    const problems = watch(page, allowedErrors);
    await use(page);
    expect(problems, "console errors, page errors and outside requests").toEqual([]);
  },
  /** A page in a fresh browser with no session. */
  signedOut: async ({ browser, request, allowedErrors }, use) => {
    await resetDatabase(request);
    const context = await (browser as Browser).newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    const problems = watch(page, allowedErrors);
    await use(page);
    await context.close();
    expect(problems, "console errors, page errors and outside requests").toEqual([]);
  },
  api: async ({ request }, use) => {
    await use(new Api(request, savedToken()));
  },
});

/** The access token in Test User's saved session. */
function savedToken(): string {
  const state = JSON.parse(fs.readFileSync(SIGNED_IN, "utf-8"));
  const entry = state.origins
    .flatMap((origin: { localStorage: { name: string; value: string }[] }) => origin.localStorage)
    .find((item: { name: string }) => item.name === "accountable-auth");
  return JSON.parse(entry.value).access_token;
}

/** Sign in through the sign-in screen, on whatever page is open. */
export async function signInAs(page: Page, user: { email: string }) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("any password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeHidden();
}

/** Reads and writes through the API as Test User, to set up a test or check what the screen shows. */
export class Api {
  private headers: Record<string, string>;

  constructor(
    private request: APIRequestContext,
    token: string,
  ) {
    this.headers = { Authorization: `Bearer ${token}` };
  }

  async get<T = any>(path: string): Promise<T> {
    const response = await this.request.get(`/api${path}`, { headers: this.headers });
    expect(response.ok(), `GET ${path}`).toBeTruthy();
    return response.json();
  }

  async post<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.post(`/api${path}`, { data: body, headers: this.headers });
    expect(response.ok(), `POST ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async patch<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.patch(`/api${path}`, { data: body, headers: this.headers });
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
