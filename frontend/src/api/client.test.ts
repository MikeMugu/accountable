import { describe, expect, it, vi } from "vitest";

import { mockApi } from "../test/fetchMock";
import { endSession, getToken } from "../test/session";
import { ApiError, del, get, getPublic, patch, post } from "./client";

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error("Expected the call to fail");
}

describe("api client", () => {
  it("sends JSON bodies and returns the parsed reply", async () => {
    const { calls } = mockApi({
      "POST /api/contacts": (body: unknown) => ({
        status: 201,
        body: { id: 7, ...(body as object) },
      }),
      "PATCH /api/contacts/7": (body: unknown) => ({ body: { id: 7, ...(body as object) } }),
      "GET /api/contacts/7": { id: 7, name: "Ada" },
    });

    expect(await post("/contacts", { name: "Ada" })).toEqual({ id: 7, name: "Ada" });
    expect(await patch("/contacts/7", { name: "Grace" })).toEqual({ id: 7, name: "Grace" });
    expect(await get("/contacts/7")).toEqual({ id: 7, name: "Ada" });
    expect(calls.map((c) => [c.method, c.path, c.body])).toEqual([
      ["POST", "/api/contacts", { name: "Ada" }],
      ["PATCH", "/api/contacts/7", { name: "Grace" }],
      ["GET", "/api/contacts/7", undefined],
    ]);
  });

  it("posts an empty object when no body is given", async () => {
    const { calls } = mockApi({ "POST /api/deals/1/move": { ok: true } });
    await post("/deals/1/move");
    expect(calls[0]!.body).toEqual({});
  });

  it("returns nothing for a 204 reply", async () => {
    mockApi({ "DELETE /api/contacts/7": () => ({ status: 204 }) });
    await expect(del("/contacts/7")).resolves.toBeUndefined();
  });

  it("explains when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = await failure(get("/contacts"));
    expect(error.status).toBe(0);
    expect(error.message).toBe("Can't reach Accountable. Check the app is running.");
  });

  it("says a missing record no longer exists", async () => {
    mockApi({});
    const error = await failure(get("/contacts/99"));
    expect(error.status).toBe(404);
    expect(error.message).toBe("That record no longer exists.");
  });

  it("turns a 422 reply into field errors, keeping the first message per field", async () => {
    mockApi({
      "POST /api/contacts": () => ({
        status: 422,
        body: {
          detail: [
            { field: "email", message: "Enter a valid email." },
            { field: "email", message: "Email is too long." },
            { field: "name", message: "Name is required." },
            { message: "No field here." },
          ],
        },
      }),
    });
    const error = await failure(post("/contacts", { email: "x" }));
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({
      email: "Enter a valid email.",
      name: "Name is required.",
    });
    expect(error.message).toBe("Enter a valid email.");
  });

  it("falls back to a general message when the error has no details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Internal Server Error", { status: 500 })),
    );
    const error = await failure(get("/dashboard"));
    expect(error.status).toBe(500);
    expect(error.fieldErrors).toEqual({});
    expect(error.message).toBe("Something went wrong. Try again.");
  });

  it("R-AUTH-4: sends the sign-in token on every call", async () => {
    const { headers } = mockApi({ "GET /api/deals": [], "POST /api/deals": { id: 1 } });
    await get("/deals");
    await post("/deals", { name: "x" });
    expect(headers.map((h) => h.Authorization)).toEqual(["Bearer test-token", "Bearer test-token"]);
  });

  it("sends no token when there is no session, or to the public routes", async () => {
    getToken.mockResolvedValueOnce(null);
    const { headers } = mockApi({ "GET /api/deals": [], "GET /api/auth/config": {} });
    await get("/deals");
    await getPublic("/auth/config");
    expect(headers.map((h) => h.Authorization)).toEqual([undefined, undefined]);
    expect(getToken).toHaveBeenCalledTimes(1);
  });

  it("R-AUTH-5: a 401 ends the session", async () => {
    mockApi({ "GET /api/deals": () => ({ status: 401, body: { detail: "Not signed in" } }) });
    const error = await failure(get("/deals"));
    expect(error.status).toBe(401);
    expect(error.message).toBe("Your session has ended. Sign in again.");
    expect(endSession).toHaveBeenCalled();
  });
});
