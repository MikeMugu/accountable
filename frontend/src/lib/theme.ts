/**
 * The theme (R-THEME-1 to R-THEME-4, R-THEME-7): the choice is Light, Dark or System, and the
 * mode on screen is the `data-theme` attribute on <html>: absent for light, `dark` for dark.
 * index.html applies the saved choice before the app loads, using the same key; after that,
 * this is the only code that reads or writes either.
 */
export type ThemeChoice = "light" | "dark" | "system";
export type Mode = "light" | "dark";

export const THEME_KEY = "accountable-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const CHOICES: ThemeChoice[] = ["light", "dark", "system"];

/** The saved choice. Anything else, including blocked storage, is Light. */
export function readTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return CHOICES.find((choice) => choice === saved) ?? "light";
  } catch {
    return "light";
  }
}

/** Remember the choice in this browser. If storage is blocked, it lasts until a reload. */
export function saveTheme(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage can be blocked by the browser; the choice still applies to this page.
  }
}

function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null;
}

/** The mode a choice shows: System asks the device. */
export function modeFor(choice: ThemeChoice): Mode {
  if (choice !== "system") return choice;
  return deviceQuery()?.matches ? "dark" : "light";
}

/** Show the page in the given mode. Everything follows through the CSS tokens. */
export function applyTheme(mode: Mode): void {
  if (mode === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
}

let stopFollowing: (() => void) | null = null;

/** Apply a choice. While it is System, follow the device's setting as it changes (R-THEME-7). */
export function followTheme(choice: ThemeChoice): void {
  stopFollowing?.();
  stopFollowing = null;
  applyTheme(modeFor(choice));
  const query = choice === "system" ? deviceQuery() : null;
  if (!query) return;
  const onChange = (event: MediaQueryListEvent) => applyTheme(event.matches ? "dark" : "light");
  query.addEventListener("change", onChange);
  stopFollowing = () => query.removeEventListener("change", onChange);
}

/** Pick a theme in the user menu: it applies at once and is remembered (R-THEME-2, R-THEME-3). */
export function chooseTheme(choice: ThemeChoice): void {
  saveTheme(choice);
  followTheme(choice);
}
