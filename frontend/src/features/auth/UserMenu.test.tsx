import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { followTheme, THEME_KEY } from "../../lib/theme";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { signOut } from "../../test/session";
import { UserMenu } from "./UserMenu";

const PRIYA = { id: "u1", name: "Priya Shah", email: "priya.shah@example.com" };

async function openMenu() {
  mockApi({ "GET /api/me": PRIYA });
  const result = renderWithApp(<UserMenu />);
  const button = screen.getByRole("button", { name: "Account menu" });
  await screen.findByText("PS");
  await userEvent.click(button);
  return { ...result, button, menu: await screen.findByRole("menu") };
}

const radio = (name: string) => screen.getByRole("menuitemradio", { name });

afterEach(() => {
  followTheme("light");
  localStorage.clear();
});

describe("UserMenu", () => {
  it("R-USER-4: shows the initials, with the name as the tooltip", async () => {
    mockApi({ "GET /api/me": PRIYA });
    renderWithApp(<UserMenu />);
    const button = screen.getByRole("button", { name: "Account menu" });
    expect(await screen.findByText("PS")).toBe(button);
    expect(button).toHaveAttribute("title", "Priya Shah");
  });

  it("R-USER-4: the menu shows the name, the email, the theme and Sign out", async () => {
    const { menu } = await openMenu();
    expect(menu).toHaveTextContent("Priya Shah");
    expect(menu).toHaveTextContent("priya.shah@example.com");
    expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual([
      "Light",
      "Dark",
      "System",
    ]);
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });

  it("R-THEME-2: the current theme is ticked, and picking one applies and saves it", async () => {
    localStorage.setItem(THEME_KEY, "dark");
    await openMenu();
    expect(radio("Dark")).toHaveAttribute("aria-checked", "true");
    expect(radio("Light")).toHaveAttribute("aria-checked", "false");

    await userEvent.click(radio("Light"));
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(document.documentElement).not.toHaveAttribute("data-theme");

    await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
    await userEvent.click(radio("Dark"));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
    await userEvent.click(radio("System"));
    expect(localStorage.getItem(THEME_KEY)).toBe("system");
  });

  it("R-AUTH-6: Sign out ends the session and clears the cached data", async () => {
    const { client } = await openMenu();
    client.setQueryData(["/deals"], [{ id: 1 }]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalled();
    expect(client.getQueryData(["/deals"])).toBeUndefined();
  });

  it("R-USER-5: opens from the keyboard, and Escape closes it and returns the focus", async () => {
    mockApi({ "GET /api/me": PRIYA });
    renderWithApp(<UserMenu />);
    const button = screen.getByRole("button", { name: "Account menu" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    // Opened from the keyboard, the first item has the focus; the arrows move on from there.
    expect(radio("Light")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(radio("Dark")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard(" ");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });

  it("R-USER-5: Enter picks the highlighted item", async () => {
    mockApi({ "GET /api/me": PRIYA });
    renderWithApp(<UserMenu />);
    screen.getByRole("button", { name: "Account menu" }).focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("menu");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });
});
