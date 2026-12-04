import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Route, Routes, useLocation } from "react-router";

import { AppShell } from "./AppShell";
import { mockApi } from "./test/fetchMock";
import { renderWithApp } from "./test/render";

function Where() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderShell(route = "/") {
  return renderWithApp(
    <Routes>
      <Route element={<AppShell />}>
        <Route path="*" element={<Where />} />
      </Route>
    </Routes>,
    { route },
  );
}

function mockLists() {
  return mockApi({
    "GET /api/organizations": [
      { id: 1, name: "Acme Corp" },
      { id: 2, name: "Globex" },
    ],
    "GET /api/contacts": [{ id: 3, name: "Ada Acker" }],
    "GET /api/deals": [{ id: 4, name: "Acme renewal" }],
  });
}

const location = () => screen.getByTestId("location");
const search = () => screen.getByRole("combobox", { name: "Search everything" });

describe("AppShell", () => {
  it("navigates with the top bar and marks the current page", async () => {
    renderShell("/deals");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Deals" })).toHaveClass("active");
    expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveClass("active");

    await userEvent.click(within(nav).getByRole("link", { name: "Contacts" }));
    expect(location()).toHaveTextContent("/contacts");
    expect(within(nav).getByRole("link", { name: "Contacts" })).toHaveClass("active");

    await userEvent.click(screen.getByRole("link", { name: "Accountable, go to the dashboard" }));
    expect(location()).toHaveTextContent(/^\/$/);
  });

  it("R-THEME-2: has the light/dark toggle in the top bar, between search and Add deal, on every route", () => {
    for (const route of ["/", "/pipeline", "/deals/4", "/contacts", "/organizations/1"]) {
      const { unmount } = renderShell(route);
      const toggle = within(screen.getByRole("banner")).getByRole("button", {
        name: "Switch to dark mode",
      });
      const addDeal = screen.getByRole("button", { name: "Add deal" });
      expect(search().compareDocumentPosition(toggle)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(toggle.compareDocumentPosition(addDeal)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      unmount();
    }
  });

  it("opens the deal form from Add deal", async () => {
    mockApi({ "GET /api/organizations": [], "GET /api/contacts": [] });
    renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("shows the Ctrl K hint, and Cmd K on a Mac", () => {
    const { unmount } = renderShell();
    expect(screen.getByText("Ctrl K")).toBeInTheDocument();
    unmount();
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh; Mac OS X)");
    renderShell();
    expect(screen.getByText("⌘K")).toBeInTheDocument();
  });

  it("Ctrl+K and Cmd+K focus the search field from anywhere", async () => {
    renderShell();
    expect(search()).not.toHaveFocus();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(search()).toHaveFocus();
    search().blur();
    await userEvent.keyboard("{Meta>}K{/Meta}");
    expect(search()).toHaveFocus();
    search().blur();
    await userEvent.keyboard("k");
    expect(search()).not.toHaveFocus();
  });

  it("finds deals, contacts and organizations by name and opens one with the keyboard", async () => {
    mockLists();
    renderShell();
    await userEvent.type(search(), "ac");
    const results = await screen.findByRole("listbox");
    await waitFor(() => expect(within(results).getAllByRole("option")).toHaveLength(3));
    const options = within(results).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Acme renewalDeal",
      "Ada AckerContact",
      "Acme CorpOrganization",
    ]);
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}");
    expect(within(results).getByRole("option", { name: /Ada Acker/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.keyboard("{Enter}");
    expect(location()).toHaveTextContent("/contacts/3");
    expect(search()).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens a result when it is clicked", async () => {
    mockLists();
    renderShell();
    await userEvent.type(search(), "globex");
    // Results act on mouse down, so the field keeps focus until the page changes.
    fireEvent.mouseDown(await screen.findByRole("option", { name: /Globex/ }));
    expect(location()).toHaveTextContent("/organizations/2");
  });

  it("says when nothing matches, and Enter then does nothing", async () => {
    mockLists();
    renderShell("/pipeline");
    await userEvent.type(search(), "zzz");
    expect(await screen.findByText("No matches")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(location()).toHaveTextContent("/pipeline");
  });

  it("closes the results on Escape and when the field loses focus", async () => {
    mockLists();
    renderShell();
    await userEvent.type(search(), "acme");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await userEvent.type(search(), "{Backspace}e");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    vi.useFakeTimers();
    try {
      fireEvent.blur(search());
      expect(screen.getByRole("listbox")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(200));
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not search for blank text", async () => {
    const { calls } = mockLists();
    renderShell();
    await userEvent.type(search(), "   ");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
