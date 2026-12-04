import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { applyTheme, readTheme, saveTheme, THEME_KEY } from "./theme";

const root = () => document.documentElement;

afterEach(() => {
  localStorage.clear();
  root().removeAttribute("data-theme");
});

describe("theme", () => {
  it("R-THEME-1: is light when nothing is stored", () => {
    expect(readTheme()).toBe("light");
  });

  it("R-THEME-3: reads back a stored dark", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readTheme()).toBe("dark");
  });

  it("R-THEME-3: saves the choice under the key, and reads it back", () => {
    saveTheme("dark");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
    expect(readTheme()).toBe("dark");
    saveTheme("light");
    expect(localStorage.getItem("accountable-theme")).toBe("light");
    expect(readTheme()).toBe("light");
  });

  it("R-THEME-3: an unknown value gives light", () => {
    localStorage.setItem(THEME_KEY, "purple");
    expect(readTheme()).toBe("light");
  });

  it("R-THEME-3: blocked storage gives light, and saving does not throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(readTheme()).toBe("light");
    expect(() => saveTheme("dark")).not.toThrow();
  });

  it("sets and removes data-theme on <html>", () => {
    applyTheme("dark");
    expect(root()).toHaveAttribute("data-theme", "dark");
    applyTheme("light");
    expect(root()).not.toHaveAttribute("data-theme");
  });

  it("R-THEME-4: index.html applies the mode before the app, with the same key", () => {
    const html = readFileSync(path.join(__dirname, "../../index.html"), "utf8");
    const inline = html.indexOf(`"${THEME_KEY}"`);
    expect(inline).toBeGreaterThan(0);
    expect(inline).toBeLessThan(html.indexOf('type="module"'));
    expect(inline).toBeLessThan(html.indexOf("</head>"));
  });
});
