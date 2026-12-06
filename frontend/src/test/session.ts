/**
 * A stand-in for features/auth/session.ts in every Vitest test (see setup.ts), signed in as
 * Test User unless a test says otherwise. Tests drive it with setSessionState.
 */
import { vi } from "vitest";

import type { SessionState, SignInResult } from "../features/auth/session";

const SIGNED_IN: SessionState = { status: "signed-in" };
let state: SessionState = SIGNED_IN;
const listeners = new Set<() => void>();

export function setSessionState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const getState = () => state;
export const onChange = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const start = vi.fn(async () => {});
export const getToken = vi.fn(async (): Promise<string | null> => "test-token");
export const signIn = vi.fn(async (): Promise<SignInResult> => "ok");
export const signOut = vi.fn(async () => setSessionState({ status: "signed-out", ended: false }));
export const endSession = vi.fn(async () => {
  if (state.status === "signed-in") setSessionState({ status: "signed-out", ended: true });
});

export function resetSession() {
  state = SIGNED_IN;
  listeners.clear();
  for (const mock of [start, getToken, signIn, signOut, endSession]) mock.mockClear();
  getToken.mockImplementation(async () => "test-token");
  signIn.mockImplementation(async () => "ok");
}
