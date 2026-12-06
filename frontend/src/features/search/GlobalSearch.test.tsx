import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { SearchResults } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { GlobalSearch } from "./GlobalSearch";

const ACME: SearchResults = {
  organizations: [{ id: 1, name: "Acme Corp", industry: "Manufacturing" }],
  contacts: [
    { id: 3, name: "Ivy Acmeworth", organization_name: "Acme Corp" },
    { id: 4, name: "Sam Acme", organization_name: null },
  ],
  deals: [{ id: 9, name: "Acme renewal", organization_name: "Acme Corp", stage: "proposal" }],
};
const NONE: SearchResults = { organizations: [], contacts: [], deals: [] };

function Where() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderSearch(results: Record<string, SearchResults> = { acme: ACME }) {
  const routes = Object.fromEntries(
    Object.entries(results).map(([q, body]) => [
      `GET /api/search?q=${encodeURIComponent(q)}`,
      body,
    ]),
  );
  const api = mockApi(routes);
  renderWithApp(
    <>
      <GlobalSearch />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </>,
    { route: "/pipeline" },
  );
  return api;
}

const field = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search everything" });
const location = () => screen.getByTestId("location");
const options = () => screen.getAllByRole("option");
const highlighted = () => options().find((o) => o.getAttribute("aria-selected") === "true");

async function typeAndWait(text: string) {
  await userEvent.type(field(), text);
  return screen.findByRole("listbox", { name: "Search results" });
}

describe("GlobalSearch", () => {
  it("R-SRCH-1: groups the results as Organizations, Contacts and Deals, with their details", async () => {
    renderSearch();
    const list = await typeAndWait("acme");
    const groups = within(list).getAllByRole("group");
    expect(
      groups.map((g) => g.getAttribute("aria-labelledby") && g.firstChild?.textContent),
    ).toEqual(["Organizations", "Contacts", "Deals"]);
    // R-SRCH-8: each group is labelled by its heading.
    expect(within(list).getByRole("group", { name: "Contacts" })).toBeInTheDocument();
    expect(options().map((o) => o.textContent)).toEqual([
      "Acme CorpManufacturing",
      "Ivy AcmeworthAcme Corp",
      "Sam Acme",
      "Acme renewalAcme CorpProposal",
    ]);
  });

  it("R-SRCH-1: shows the matching part of the name in semibold", async () => {
    renderSearch();
    await typeAndWait("acme");
    const ivy = screen.getByRole("option", { name: /Ivy Acmeworth/ });
    expect(ivy.querySelector("strong")).toHaveTextContent("Acme");
  });

  it("R-SRCH-1: leaves out groups with no results", async () => {
    renderSearch({ acme: { ...ACME, contacts: [] } });
    const list = await typeAndWait("acme");
    expect(within(list).queryByRole("group", { name: "Contacts" })).toBeNull();
    expect(within(list).getAllByRole("group")).toHaveLength(2);
  });

  it("R-SRCH-6: says when nothing matches, and Enter then does nothing", async () => {
    renderSearch({ zzz: NONE });
    const list = await typeAndWait("zzz");
    expect(list).toHaveTextContent("No matches for “zzz”.");
    await userEvent.keyboard("{Enter}");
    expect(location()).toHaveTextContent("/pipeline");
  });

  it("R-SRCH-4: Down and Up move through the groups and wrap at both ends", async () => {
    renderSearch();
    await typeAndWait("acme");
    expect(highlighted()).toBeUndefined();
    await userEvent.keyboard("{ArrowDown}");
    expect(highlighted()).toHaveTextContent("Acme Corp");
    expect(field()).toHaveAttribute("aria-activedescendant", highlighted()!.id); // R-SRCH-8
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(highlighted()).toHaveTextContent("Acme renewal");
    await userEvent.keyboard("{ArrowDown}");
    expect(highlighted()).toHaveTextContent("Acme Corp");
    await userEvent.keyboard("{ArrowUp}");
    expect(highlighted()).toHaveTextContent("Acme renewal");
  });

  it("R-SRCH-4: Up with nothing highlighted goes to the last result", async () => {
    renderSearch();
    await typeAndWait("acme");
    await userEvent.keyboard("{ArrowUp}");
    expect(highlighted()).toHaveTextContent("Acme renewal");
  });

  it("R-SRCH-4: Enter opens the highlighted record, clears the field and closes", async () => {
    renderSearch();
    await typeAndWait("acme");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(location()).toHaveTextContent("/contacts/3");
    expect(field()).toHaveValue("");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("R-SRCH-4: Enter with nothing highlighted opens the first result", async () => {
    renderSearch();
    await typeAndWait("acme");
    await userEvent.keyboard("{Enter}");
    expect(location()).toHaveTextContent("/organizations/1");
  });

  it("R-SRCH-4: clicking a result opens it", async () => {
    renderSearch();
    await typeAndWait("acme");
    fireEvent.mouseEnter(screen.getByRole("option", { name: /Acme renewal/ }));
    expect(highlighted()).toHaveTextContent("Acme renewal");
    fireEvent.mouseDown(screen.getByRole("option", { name: /Acme renewal/ }));
    expect(location()).toHaveTextContent("/deals/9");
  });

  it("R-SRCH-5: Escape closes the dropdown, and so does leaving the field", async () => {
    renderSearch({ acme: ACME, acm: ACME });
    await typeAndWait("acme");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    await userEvent.type(field(), "{Backspace}");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    fireEvent.blur(field());
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("R-SRCH-5: shows no dropdown for an empty or blank field, and asks nothing", async () => {
    const { calls } = renderSearch();
    await userEvent.type(field(), "   ");
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("waits for typing to pause before asking the API", async () => {
    const { calls } = renderSearch({ a: NONE, acme: ACME });
    await userEvent.type(field(), "acme");
    await screen.findByRole("listbox");
    expect(calls.map((c) => c.path)).toEqual(["/api/search?q=acme"]);
  });

  it("R-SRCH-7: Ctrl+K and Cmd+K focus the field from anywhere and select its text", async () => {
    renderSearch();
    await userEvent.type(field(), "old");
    field().blur();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(field()).toHaveFocus();
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 3]);
    field().blur();
    await userEvent.keyboard("{Meta>}K{/Meta}");
    expect(field()).toHaveFocus();
    field().blur();
    await userEvent.keyboard("k");
    expect(field()).not.toHaveFocus();
  });

  it("shows the Ctrl K hint", () => {
    renderSearch();
    expect(screen.getByText("Ctrl K")).toBeInTheDocument();
  });

  it("shows Cmd K on a Mac", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh; Mac OS X)");
    renderSearch();
    expect(screen.getByText("⌘K")).toBeInTheDocument();
  });
});
