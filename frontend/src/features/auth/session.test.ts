import { beforeEach, describe, expect, it, vi } from "vitest";

// The real session module, with Supabase's client and the sign-in settings replaced.
vi.unmock("./session");

const fake = vi.hoisted(() => ({
  options: null as Record<string, unknown> | null,
  authListener: null as ((event: string, session: unknown) => void) | null,
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getPublic: vi.fn(),
}));

vi.mock("@supabase/auth-js", () => ({
  GoTrueClient: vi.fn(function (this: unknown, options: Record<string, unknown>) {
    fake.options = options;
    return {
      getSession: fake.getSession,
      signInWithPassword: fake.signInWithPassword,
      signOut: fake.signOut,
      onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
        fake.authListener = listener;
      },
    };
  }),
  isAuthApiError: (error: { name?: string }) => error?.name === "AuthApiError",
}));

vi.mock("../../api/client", () => ({ getPublic: fake.getPublic }));

const SESSION = { access_token: "token-1" };

async function loadSession() {
  vi.resetModules();
  return import("./session");
}

beforeEach(() => {
  fake.options = null;
  fake.getPublic.mockReset().mockResolvedValue({
    supabase_url: "/api/test/supabase",
    publishable_key: "test-key",
  });
  fake.getSession.mockReset().mockResolvedValue({ data: { session: SESSION } });
  fake.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  fake.signOut.mockReset().mockResolvedValue({ error: null });
});

describe("session", () => {
  it("makes the stand-in's relative address absolute, and leaves Supabase's alone", async () => {
    const { authUrl } = await loadSession();
    const origin = "http://localhost:5174";
    expect(authUrl({ supabase_url: "/api/test/supabase", publishable_key: "" }, origin)).toBe(
      "http://localhost:5174/api/test/supabase/auth/v1",
    );
    expect(authUrl({ supabase_url: "https://p.supabase.co/", publishable_key: "" }, origin)).toBe(
      "https://p.supabase.co/auth/v1",
    );
  });

  it("R-AUTH-3: sets up a client that keeps and renews the session", async () => {
    const session = await loadSession();
    await session.start();
    expect(fake.options).toMatchObject({
      headers: { apikey: "test-key" },
      persistSession: true,
      autoRefreshToken: true,
    });
    expect(String(fake.options?.url)).toMatch(/\/api\/test\/supabase\/auth\/v1$/);
  });

  it("starts signed in with a saved session and signed out without one", async () => {
    const session = await loadSession();
    expect(session.getState()).toEqual({ status: "loading" });
    await session.start();
    expect(session.getState()).toEqual({ status: "signed-in" });

    fake.getSession.mockResolvedValue({ data: { session: null } });
    const fresh = await loadSession();
    await fresh.start();
    expect(fresh.getState()).toEqual({ status: "signed-out", ended: false });
  });

  it("starts signed out when the settings can't be fetched, and tries again later", async () => {
    fake.getPublic.mockRejectedValueOnce(new Error("offline"));
    const session = await loadSession();
    await session.start();
    expect(session.getState()).toEqual({ status: "signed-out", ended: false });
    expect(await session.getToken()).toBe("token-1");
  });

  it("gives the current token, or none", async () => {
    const session = await loadSession();
    expect(await session.getToken()).toBe("token-1");
    fake.getSession.mockResolvedValue({ data: { session: null } });
    expect(await session.getToken()).toBeNull();
    fake.getSession.mockRejectedValue(new Error("broken"));
    expect(await session.getToken()).toBeNull();
  });

  it("R-AUTH-2: tells a wrong password from an unreachable service", async () => {
    const session = await loadSession();
    expect(await session.signIn("a@b.co", "x")).toBe("ok");
    expect(fake.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.co", password: "x" });

    fake.signInWithPassword.mockResolvedValueOnce({ error: { name: "AuthApiError", status: 400 } });
    expect(await session.signIn("a@b.co", "x")).toBe("wrong");
    fake.signInWithPassword.mockResolvedValueOnce({ error: { name: "AuthRetryable", status: 0 } });
    expect(await session.signIn("a@b.co", "x")).toBe("offline");
    fake.signInWithPassword.mockRejectedValueOnce(new Error("network"));
    expect(await session.signIn("a@b.co", "x")).toBe("offline");
  });

  it("follows Supabase's sign-in and sign-out events, telling subscribers", async () => {
    const session = await loadSession();
    fake.getSession.mockResolvedValue({ data: { session: null } });
    await session.start();
    const listener = vi.fn();
    const unsubscribe = session.onChange(listener);

    fake.authListener!("SIGNED_IN", SESSION);
    expect(session.getState()).toEqual({ status: "signed-in" });
    fake.authListener!("SIGNED_OUT", null);
    expect(session.getState()).toEqual({ status: "signed-out", ended: false });
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    fake.authListener!("SIGNED_IN", SESSION);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("R-AUTH-6: signs out, even when Supabase can't be reached", async () => {
    const session = await loadSession();
    await session.start();
    fake.signOut.mockRejectedValueOnce(new Error("offline"));
    await session.signOut();
    expect(session.getState()).toEqual({ status: "signed-out", ended: false });
  });

  it("R-AUTH-5: ending the session forgets it here and says why", async () => {
    const session = await loadSession();
    await session.start();
    await session.endSession();
    expect(session.getState()).toEqual({ status: "signed-out", ended: true });
    expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });

    fake.signOut.mockClear();
    await session.endSession(); // already signed out: nothing more to do
    expect(fake.signOut).not.toHaveBeenCalled();
  });

  it("R-AUTH-5: still shows the message if the local sign-out fails", async () => {
    const session = await loadSession();
    await session.start();
    fake.signOut.mockRejectedValueOnce(new Error("storage"));
    await session.endSession();
    expect(session.getState()).toEqual({ status: "signed-out", ended: true });
  });
});
