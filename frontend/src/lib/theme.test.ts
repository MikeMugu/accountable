import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  applyTheme,
  chooseTheme,
  followTheme,
  modeFor,
  readTheme,
  saveTheme,
  THEME_KEY,
} from "./theme";

const root = () => document.documentElement;

/** A device whose light or dark setting the test can change. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const query = {
    matches: dark,
    addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    listeners,
    setDark(next: boolean) {
      query.matches = next;
      listeners.forEach((listener) => listener({ matches: next } as MediaQueryListEvent));
    },
  };
}

afterEach(() => {
  followTheme("light");
  localStorage.clear();
  root().removeAttribute("data-theme");
});

describe("theme", () => {
  it("R-THEME-1: is light when nothing is stored", () => {
    expect(readTheme()).toBe("light");
  });

  it("R-THEME-3: reads back a stored dark or system", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readTheme()).toBe("dark");
    localStorage.setItem(THEME_KEY, "system");
    expect(readTheme()).toBe("system");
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

  it("R-THEME-7: System shows the device's mode", () => {
    fakeDevice(true);
    expect(modeFor("system")).toBe("dark");
    expect(modeFor("light")).toBe("light");
    fakeDevice(false);
    expect(modeFor("system")).toBe("light");
  });

  it("R-THEME-7: System is light where the browser can't say", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(modeFor("system")).toBe("light");
    expect(() => followTheme("system")).not.toThrow();
  });

  it("R-THEME-7: System follows the device's changes, until Light or Dark is picked", () => {
    const device = fakeDevice(false);
    chooseTheme("system");
    expect(localStorage.getItem(THEME_KEY)).toBe("system");
    expect(root()).not.toHaveAttribute("data-theme");
    device.setDark(true);
    expect(root()).toHaveAttribute("data-theme", "dark");
    device.setDark(false);
    expect(root()).not.toHaveAttribute("data-theme");

    chooseTheme("dark");
    expect(device.listeners.size).toBe(0);
    device.setDark(false);
    expect(root()).toHaveAttribute("data-theme", "dark");
    chooseTheme("light");
    expect(root()).not.toHaveAttribute("data-theme");
  });

  it("R-THEME-4: index.html works out System from the device too", () => {
    const html = readFileSync(path.join(__dirname, "../../index.html"), "utf8");
    expect(html).toContain('choice === "system"');
    expect(html).toContain("prefers-color-scheme: dark");
  });
});
