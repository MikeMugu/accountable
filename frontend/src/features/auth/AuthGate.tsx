import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";

import { getState, onChange, start } from "./session";
import { SignInPage } from "./SignInPage";

/**
 * The sign-in screen until there's a session, then the app at the same address (R-AUTH-1).
 * Signing out, or the API refusing the session, clears every cached screen (R-AUTH-5, R-AUTH-6).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(onChange, getState);
  const queryClient = useQueryClient();
  const signedOut = state.status === "signed-out";

  useEffect(() => {
    void start();
  }, []);

  useEffect(() => {
    if (signedOut) queryClient.clear();
  }, [signedOut, queryClient]);

  if (state.status === "loading") return null; // only while the saved session is read
  if (state.status === "signed-out") return <SignInPage ended={state.ended} />;
  return children;
}
