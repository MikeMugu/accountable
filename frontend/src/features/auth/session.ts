/**
 * The sign-in session. The only code that uses Supabase Auth (`@supabase/auth-js`).
 *
 * The client is set up from `/api/auth/config`, which gives Supabase's address and publishable
 * key, or in test mode the address of the backend's stand-in, relative to this site.
 */
import { GoTrueClient, isAuthApiError } from "@supabase/auth-js";

import { getPublic } from "../../api/client";
import type { AuthConfig } from "../../api/types";

export type SessionState =
  { status: "loading" } | { status: "signed-out"; ended: boolean } | { status: "signed-in" };

export type SignInResult = "ok" | "wrong" | "offline";

const STORAGE_KEY = "accountable-auth";

let state: SessionState = { status: "loading" };
const listeners = new Set<() => void>();
let clientPromise: Promise<GoTrueClient> | null = null;

function setState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Supabase's address, or the stand-in's, made absolute on this site. */
export function authUrl(config: AuthConfig, origin = window.location.origin): string {
  return `${new URL(config.supabase_url, origin).toString().replace(/\/$/, "")}/auth/v1`;
}

async function makeClient(): Promise<GoTrueClient> {
  const config = await getPublic<AuthConfig>("/auth/config");
  const client = new GoTrueClient({
    url: authUrl(config),
    headers: { apikey: config.publishable_key },
    storageKey: STORAGE_KEY,
    persistSession: true, // R-AUTH-3: kept across reloads and browser restarts
    autoRefreshToken: true,
    detectSessionInUrl: false,
  });
  client.onAuthStateChange((event, session) => {
    if (session) setState({ status: "signed-in" });
    else if (event === "SIGNED_OUT" && state.status === "signed-in") {
      setState({ status: "signed-out", ended: false });
    }
  });
  return client;
}

function authClient(): Promise<GoTrueClient> {
  clientPromise ??= makeClient().catch((error: unknown) => {
    clientPromise = null; // try again on the next call
    throw error;
  });
  return clientPromise;
}

/** Find out whether there's a saved session. Called once when the app starts. */
export async function start(): Promise<void> {
  try {
    const { data } = await (await authClient()).getSession();
    setState(data.session ? { status: "signed-in" } : { status: "signed-out", ended: false });
  } catch {
    setState({ status: "signed-out", ended: false });
  }
}

export function getState(): SessionState {
  return state;
}

/** Subscribe to sign-in and sign-out. Returns the unsubscribe function. */
export function onChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current access token, renewed by the client before it runs out. */
export async function getToken(): Promise<string | null> {
  try {
    const { data } = await (await authClient()).getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const { error } = await (await authClient()).signInWithPassword({ email, password });
    if (!error) return "ok";
    return isAuthApiError(error) && error.status >= 400 && error.status < 500 ? "wrong" : "offline";
  } catch {
    return "offline";
  }
}

/** Sign out here and at Supabase. The screen changes even if Supabase can't be reached. */
export async function signOut(): Promise<void> {
  try {
    await (await authClient()).signOut();
  } catch {
    // Signing out must still work offline: the local session is cleared below regardless.
  }
  setState({ status: "signed-out", ended: false });
}

/** The API refused the token (R-AUTH-5): forget the session and say why. */
export async function endSession(): Promise<void> {
  if (state.status !== "signed-in") return;
  setState({ status: "signed-out", ended: true });
  try {
    await (await authClient()).signOut({ scope: "local" });
  } catch {
    // Nothing more to clear: the state above already shows the sign-in screen.
  }
}
