import { type FormEvent, useEffect, useRef, useState } from "react";

import { SESSION_ENDED } from "../../api/client";
import { Logo } from "../../ui/Logo";
import { signIn, type SignInResult } from "./session";
import "./auth.css";

const FAILURES: Record<Exclude<SignInResult, "ok">, string> = {
  wrong: "That email and password don't match.",
  offline: "Can't reach the sign-in service. Check your internet connection.",
};

/** Email and password, through Supabase Auth (R-AUTH-2). No sign-up and no password reset. */
export function SignInPage({ ended = false }: { ended?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<Exclude<SignInResult, "ok"> | null>(null);
  const [waiting, setWaiting] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailInput.current?.focus();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWaiting(true);
    setFailure(null);
    const result = await signIn(email.trim(), password);
    if (result === "ok") return; // the gate shows the app
    setFailure(result);
    setPassword("");
    setWaiting(false);
  }

  return (
    <main className="signin">
      <div className="signin-panel panel">
        <div className="signin-brand">
          <Logo />
          Accountable
        </div>
        <p className="signin-tagline">Your team&apos;s sales CRM</p>
        <h1>Sign in</h1>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="signin-email">Email</label>
            <input
              ref={emailInput}
              id="signin-email"
              className="input"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="signin-password">Password</label>
            <input
              id="signin-password"
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={waiting}>
            {waiting ? "Signing in…" : "Sign in"}
          </button>
          {failure ? (
            <p className="signin-message error" role="alert">
              {FAILURES[failure]}
            </p>
          ) : ended ? (
            <p className="signin-message" role="status">
              {SESSION_ENDED}
            </p>
          ) : null}
        </form>
        <p className="signin-foot">Need an account? Ask whoever runs Accountable for your team.</p>
      </div>
    </main>
  );
}
