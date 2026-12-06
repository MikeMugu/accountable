import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addDays, format } from "date-fns";
import { describe, expect, it, vi } from "vitest";

import type { Activity, TimelineEntry } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { Timeline } from "./Timeline";

const day = (offset: number) => format(addDays(new Date(), offset), "yyyy-MM-dd");
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

const ada = { id: 1, name: "Ada Lovelace" };
const renewal = { id: 7, name: "Renewal" };

const entries: TimelineEntry[] = [
  {
    key: "a5",
    kind: "activity",
    id: 5,
    type: "call",
    text: "Called about pricing",
    occurred_at: hoursAgo(2),
    contact: ada,
    deal: renewal,
    follow_up_date: day(-3),
    done: false,
    created_by_name: "Priya Shah",
  },
  {
    key: "a6",
    kind: "activity",
    id: 6,
    type: "email",
    text: "Sent the contract",
    occurred_at: hoursAgo(30),
    contact: ada,
    deal: null,
    follow_up_date: day(4),
    done: false,
  },
  {
    key: "a8",
    kind: "activity",
    id: 8,
    type: "note",
    text: "Prefers mornings",
    occurred_at: hoursAgo(50),
    contact: ada,
    deal: null,
    follow_up_date: "2026-01-15",
    done: true,
  },
  {
    key: "e1",
    kind: "event",
    id: 1,
    type: "stage_changed",
    text: "Renewal moved to Proposal",
    occurred_at: hoursAgo(72),
    contact: null,
    deal: renewal,
  },
];

const owner = { kind: "contacts" as const, id: 1 };

function setup(routes: Record<string, unknown> = {}) {
  return mockApi({
    "GET /api/contacts/1/timeline": entries,
    "GET /api/contacts": [ada],
    "GET /api/deals": [{ ...renewal, contact_id: 1 }],
    ...routes,
  });
}

const item = (text: string) =>
  within(screen.getAllByTestId("timeline-entry").find((li) => li.textContent?.includes(text))!);

describe("Timeline", () => {
  it("R-ACT-2: invites logging the first activity when there is nothing yet", async () => {
    mockApi({ "GET /api/contacts/1/timeline": [] });
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);
    expect(await screen.findByText("Nothing yet")).toBeInTheDocument();
  });

  it("R-ACT-2: lists activities and system entries, linking to the other record", async () => {
    setup();
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    expect(await screen.findAllByTestId("timeline-entry")).toHaveLength(4);
    const call = item("Called about pricing");
    expect(call.getByText("2h ago")).toBeInTheDocument();
    expect(call.getByText("· Priya Shah")).toBeInTheDocument(); // R-WHO-3
    // On a contact's page the contact is implied; the deal is linked.
    expect(call.getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/7");
    expect(call.queryByRole("link", { name: "Ada Lovelace" })).toBeNull();
  });

  it("R-ACT-2: on a deal's page links the contact instead", async () => {
    mockApi({ "GET /api/deals/7/timeline": entries.slice(0, 1) });
    renderWithApp(<Timeline owner={{ kind: "deals", id: 7 }} defaults={{ deal_id: 7 }} />);

    const call = within(await screen.findByTestId("timeline-entry"));
    expect(call.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/1");
    expect(call.queryByRole("link", { name: "Renewal" })).toBeNull();
  });

  it("R-ACT-4: system entries can't be edited or deleted", async () => {
    setup();
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    expect(await screen.findAllByRole("button", { name: /^Edit activity/ })).toHaveLength(3);
    expect(item("Renewal moved to Proposal").queryAllByRole("button")).toHaveLength(0);
  });

  it("R-ACT-5: says whether each follow-up is overdue, upcoming or done", async () => {
    setup();
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    await screen.findAllByTestId("timeline-entry");
    expect(item("Called about pricing").getByText("Overdue, 3d late")).toBeInTheDocument();
    expect(item("Sent the contract").getByText(/^Follow up /)).toBeInTheDocument();
    expect(item("Prefers mornings").getByText("Follow-up Jan 15, 2026, done")).toBeInTheDocument();
    expect(item("Renewal moved to Proposal").queryByText(/follow/i)).toBeNull();
  });

  it("R-ACT-5: marks a follow-up done, and done ones not done", async () => {
    const { calls } = setup({
      "PATCH /api/activities/5": { id: 5 },
      "PATCH /api/activities/8": { id: 8 },
    });
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    await screen.findAllByTestId("timeline-entry");
    await userEvent.click(item("Called about pricing").getByRole("button", { name: "Mark done" }));
    await userEvent.click(item("Prefers mornings").getByRole("button", { name: "Mark not done" }));

    await vi.waitFor(() => expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(2));
    const patches = calls.filter((c) => c.method === "PATCH");
    expect(patches).toContainEqual({
      method: "PATCH",
      path: "/api/activities/5",
      body: { done: true },
    });
    expect(patches).toContainEqual({
      method: "PATCH",
      path: "/api/activities/8",
      body: { done: false },
    });
  });

  it("R-ACT-4: deletes an activity after confirming", async () => {
    const { calls } = setup({
      "GET /api/activities/5": {},
      "DELETE /api/activities/5": () => ({ status: 204 }),
    });
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Delete activity: Called about pricing" }),
    );
    const confirm = within(await screen.findByRole("dialog", { name: "Delete activity?" }));
    expect(confirm.getByText("Call: Called about pricing")).toBeInTheDocument();
    expect(
      await confirm.findByText(/removed from every timeline it appears in/),
    ).toBeInTheDocument();
    await userEvent.click(confirm.getByRole("button", { name: "Delete" }));

    await vi.waitFor(() =>
      expect(calls).toContainEqual({
        method: "DELETE",
        path: "/api/activities/5",
        body: undefined,
      }),
    );
    expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("R-ACT-4: opens the activity for editing", async () => {
    const saved: Activity = {
      id: 6,
      type: "email",
      description: "Sent the contract",
      occurred_at: hoursAgo(30),
      follow_up_date: day(4),
      contact_id: 1,
      deal_id: null,
      done: false,
      created_at: "",
      created_by_name: "Test User",
      updated_at: "",
      updated_by_name: "Test User",
    };
    setup({ "GET /api/activities/6": saved });
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Edit activity: Sent the contract" }),
    );
    const form = within(await screen.findByRole("dialog", { name: "Edit activity" }));
    expect(await form.findByRole("textbox", { name: "Description" })).toHaveValue(
      "Sent the contract",
    );
    await userEvent.click(form.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("R-ACT-1: logging from the page fills in its record", async () => {
    setup();
    renderWithApp(<Timeline owner={owner} defaults={{ contact_id: 1 }} />);

    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    const form = within(await screen.findByRole("dialog", { name: "Log activity" }));
    expect(await form.findByRole("combobox", { name: "Contact" })).toHaveValue("1");
  });
});
