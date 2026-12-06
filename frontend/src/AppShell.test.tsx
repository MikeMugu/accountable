import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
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

  it("R-USER-4: the top bar has search, Add deal and the initials button last, and no theme toggle", async () => {
    mockApi({ "GET /api/me": { id: "u1", name: "Priya Shah", email: "priya@example.com" } });
    renderShell();
    const bar = within(screen.getByRole("banner"));
    const account = bar.getByRole("button", { name: "Account menu" });
    expect(await bar.findByText("PS")).toBe(account);
    const addDeal = bar.getByRole("button", { name: "Add deal" });
    expect(search().compareDocumentPosition(addDeal)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(addDeal.compareDocumentPosition(account)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(bar.queryByRole("button", { name: /Switch to (dark|light) mode/ })).toBeNull();
  });

  it("opens the deal form from Add deal", async () => {
    mockApi({ "GET /api/organizations": [], "GET /api/contacts": [] });
    renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("has the search field in the top bar", () => {
    renderShell();
    expect(
      within(screen.getByRole("banner")).getByRole("combobox", { name: "Search everything" }),
    ).toBeInTheDocument();
  });
});
