import { useQuery } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { mockApi } from "../test/fetchMock";
import { renderWithApp } from "../test/render";
import { useApi, useDeleteRecord, useSaveRecord } from "./hooks";

type Contact = { id: number; name: string };

/** Shows the contact list and one contact, as a list page and a detail page would. */
function Screen({ children }: { children: ReactNode }) {
  const list = useApi<Contact[]>("/contacts");
  const one = useApi<Contact>("/contacts/5");
  return (
    <>
      <p>{list.data ? `${list.data.length} contacts` : "loading list"}</p>
      <p>{one.data ? `Viewing ${one.data.name}` : "loading one"}</p>
      {children}
    </>
  );
}

function SaveButtons() {
  const save = useSaveRecord<{ name: string }, Contact>("/contacts");
  return (
    <>
      <button type="button" onClick={() => save.mutate({ payload: { name: "New" } })}>
        Create
      </button>
      <button type="button" onClick={() => save.mutate({ id: 5, payload: { name: "Renamed" } })}>
        Update
      </button>
    </>
  );
}

function DeleteButton() {
  const remove = useDeleteRecord("/contacts");
  return (
    <button type="button" onClick={() => remove.mutate(5)}>
      Delete
    </button>
  );
}

const gets = (calls: { method: string; path: string }[]) =>
  calls.filter((c) => c.method === "GET").map((c) => c.path);

describe("shared API hooks", () => {
  it("useApi only fetches when enabled", async () => {
    const { calls } = mockApi({ "GET /api/contacts": [] });
    function Disabled() {
      const q = useApi<Contact[]>("/contacts", false);
      return <p>{q.fetchStatus}</p>;
    }
    renderWithApp(<Disabled />);
    expect(screen.getByText("idle")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("creates without an id, updates with one, and refreshes what's on screen", async () => {
    const { calls } = mockApi({
      "GET /api/contacts": [{ id: 5, name: "Ada" }],
      "GET /api/contacts/5": { id: 5, name: "Ada" },
      "POST /api/contacts": { id: 6, name: "New" },
      "PATCH /api/contacts/5": { id: 5, name: "Renamed" },
    });
    renderWithApp(
      <Screen>
        <SaveButtons />
      </Screen>,
    );
    await screen.findByText("Viewing Ada");
    expect(gets(calls)).toEqual(["/api/contacts", "/api/contacts/5"]);

    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(gets(calls)).toHaveLength(4));
    await userEvent.click(screen.getByRole("button", { name: "Update" }));
    await waitFor(() => expect(gets(calls)).toHaveLength(6));

    const writes = calls.filter((c) => c.method !== "GET");
    expect(writes).toEqual([
      { method: "POST", path: "/api/contacts", body: { name: "New" } },
      { method: "PATCH", path: "/api/contacts/5", body: { name: "Renamed" } },
    ]);
  });

  it("after a delete, refreshes lists but not the deleted record or its preview", async () => {
    let previews = 0;
    const { calls } = mockApi({
      "GET /api/contacts": [{ id: 5, name: "Ada" }],
      "GET /api/contacts/5": { id: 5, name: "Ada" },
      "DELETE /api/contacts/5": () => ({ status: 204 }),
    });
    function Preview() {
      useQuery({
        queryKey: ["delete-preview", "/contacts/5"],
        queryFn: () => ++previews,
      });
      return null;
    }
    renderWithApp(
      <Screen>
        <Preview />
        <DeleteButton />
      </Screen>,
    );
    await screen.findByText("Viewing Ada");
    await waitFor(() => expect(previews).toBe(1));

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(gets(calls)).toEqual(["/api/contacts", "/api/contacts/5", "/api/contacts"]),
    );
    expect(previews).toBe(1);
  });
});
