import { vi } from "vitest";

type Reply = { status?: number; body?: unknown };
type Handler = (body: unknown) => Reply | Promise<Reply>;

/** Mocks `fetch` for API calls. Keys are "METHOD /api/path"; values are a body or a handler. */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const headers: Record<string, string>[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const method = (init.method ?? "GET").toUpperCase();
    const path = String(input);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    headers.push((init.headers ?? {}) as Record<string, string>);
    const route = routes[`${method} ${path}`];
    if (route === undefined) {
      return new Response(JSON.stringify({ detail: "not mocked" }), { status: 404 });
    }
    const reply: Reply =
      typeof route === "function" ? await (route as Handler)(body) : { body: route };
    const status = reply.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(reply.body ?? null), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, headers, fetchMock };
}
