import { Moon, Sun } from "lucide-react";
import { useState } from "react";

import { applyTheme, readTheme, saveTheme } from "../lib/theme";

/** Switches between light and dark mode, and remembers the choice (R-THEME-2, R-THEME-3). */
export function ThemeToggle() {
  const [mode, setMode] = useState(readTheme);
  const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const Icon = mode === "dark" ? Sun : Moon;

  function toggle() {
    const next = mode === "dark" ? "light" : "dark";
    applyTheme(next);
    saveTheme(next);
    setMode(next);
  }

  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label={label}
      title={label}
      data-mode={mode}
      onClick={toggle}
    >
      <Icon size={17} strokeWidth={1.75} aria-hidden />
    </button>
  );
}
