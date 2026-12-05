import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { THEME_KEY } from "../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const root = () => document.documentElement;

afterEach(() => {
  localStorage.clear();
  root().removeAttribute("data-theme");
});

describe("ThemeToggle", () => {
  it("R-THEME-2: offers dark mode, with a moon, when the page is light", () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(button).toHaveAttribute("title", "Switch to dark mode");
    expect(button.querySelector("svg")).toHaveClass("lucide-moon");
  });

  it("R-THEME-2: offers light mode, with a sun, when dark is saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Switch to light mode" });
    expect(button.querySelector("svg")).toHaveClass("lucide-sun");
  });

  it("R-THEME-2: clicking switches the mode, saves it and updates the label", async () => {
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(root()).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    const button = screen.getByRole("button", { name: "Switch to light mode" });

    await userEvent.click(button);
    expect(root()).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBe(button);
  });

  it("R-THEME-2: works with the keyboard", async () => {
    render(<ThemeToggle />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(root()).toHaveAttribute("data-theme", "dark");
    await userEvent.keyboard(" ");
    expect(root()).not.toHaveAttribute("data-theme");
  });
});
