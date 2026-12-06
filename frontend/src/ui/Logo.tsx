/** The Accountable mark, shared by the top bar and the sign-in screen. */
export function Logo() {
  return (
    <svg width="24" height="24" viewBox="0 0 26 26" aria-hidden>
      <rect width="26" height="26" rx="8" style={{ fill: "var(--midnight)" }} />
      <path
        d="M7 18 13 7l6 11"
        fill="none"
        style={{ stroke: "var(--sea-green)" }}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
