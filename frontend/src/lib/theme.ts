/**
 * The light or dark mode (R-THEME-1 to R-THEME-4). The mode is the `data-theme` attribute on
 * <html>: absent for light, `dark` for dark. index.html applies the saved mode before the app
 * loads, using the same key; after that, this is the only code that reads or writes either.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** The saved mode. Anything other than a saved `dark`, including blocked storage, is light. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Remember the mode in this browser. If storage is blocked, the mode lasts until a reload. */
export function saveTheme(mode: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Storage can be blocked by the browser; the mode still applies to this page.
  }
}

/** Show the page in the given mode. Everything follows through the CSS tokens. */
export function applyTheme(mode: Theme): void {
  if (mode === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
}
