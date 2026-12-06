import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Activity } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { ActivityFormDialog } from "./ActivityForm";

const contacts = [
  { id: 1, name: "Ada Lovelace" },
  { id: 2, name: "Grace Hopper" },
];
const deals = [{ id: 7, name: "Renewal", contact_id: 1 }];

const activity: Activity = {
  id: 5,
  type: "call",
  description: "Talked pricing",
  occurred_at: "2026-11-20T14:30:00Z",
  follow_up_date: "2026-12-10",
  contact_id: 2,
  deal_id: 7,
  done: false,
  created_at: "",
  created_by_name: "Test User",
  updated_at: "",
  updated_by_name: "Test User",
};

function setup(routes: Record<string, unknown> = {}) {
  return mockApi({ "GET /api/contacts": contacts, "GET /api/deals": deals, ...routes });
}

const dialog = async (name: string) => within(await screen.findByRole("dialog", { name }));

describe("ActivityFormDialog", () => {
  it("R-ACT-1: logs an activity for the record it was opened from", async () => {
    const { calls } = setup({
      "POST /api/activities": () => ({ status: 201, body: { ...activity, id: 9 } }),
    });
    const onOpenChange = vi.fn();
    renderWithApp(
      <ActivityFormDialog open onOpenChange={onOpenChange} defaults={{ deal_id: 7 }} />,
    );

    const form = await dialog("Log activity");
    const deal = await form.findByRole("combobox", { name: "Deal" });
    expect(deal).toHaveValue("7");
    expect(form.getByRole("combobox", { name: "Contact" })).toHaveValue("");
    expect(form.getByRole("combobox", { name: "Type" })).toHaveValue("note");

    await userEvent.selectOptions(form.getByRole("combobox", { name: "Type" }), "email");
    await userEvent.selectOptions(form.getByRole("combobox", { name: "Contact" }), "Grace Hopper");
    await userEvent.type(form.getByRole("textbox", { name: "Description" }), "  Sent the quote ");
    await userEvent.click(form.getByRole("button", { name: "Log activity" }));

    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.path).toBe("/api/activities");
    expect(post.body).toMatchObject({
      type: "email",
      description: "Sent the quote",
      follow_up_date: null,
      contact_id: 2,
      deal_id: 7,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Activity logged");
  });

  it("asks for a description and a linked contact or deal before saving", async () => {
    const { calls } = setup();
    renderWithApp(<ActivityFormDialog open onOpenChange={vi.fn()} />);

    const form = await dialog("Log activity");
    await userEvent.click(await form.findByRole("button", { name: "Log activity" }));

    expect(await form.findByText("Choose a contact or a deal, or both")).toBeInTheDocument();
    expect(form.getByText("This field is required")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("R-ACT-4: edits an existing activity with its saved values filled in", async () => {
    const { calls } = setup({
      "GET /api/activities/5": activity,
      "PATCH /api/activities/5": (body: unknown) => ({
        body: { ...activity, ...(body as object) },
      }),
    });
    const onOpenChange = vi.fn();
    renderWithApp(<ActivityFormDialog open onOpenChange={onOpenChange} activityId={5} />);

    const form = await dialog("Edit activity");
    const description = await form.findByRole("textbox", { name: "Description" });
    expect(description).toHaveValue("Talked pricing");
    expect(form.getByRole("combobox", { name: "Type" })).toHaveValue("call");
    expect(form.getByRole("combobox", { name: "Contact" })).toHaveValue("2");
    expect(form.getByRole("combobox", { name: "Deal" })).toHaveValue("7");
    expect(form.getByLabelText(/Follow-up date/)).toHaveValue("2026-12-10");

    await userEvent.clear(description);
    await userEvent.type(description, "Agreed pricing");
    await userEvent.clear(form.getByLabelText(/Follow-up date/));
    await userEvent.click(form.getByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const update = calls.find((c) => c.method === "PATCH")!;
    expect(update.body).toEqual({
      type: "call",
      description: "Agreed pricing",
      occurred_at: "2026-11-20T14:30:00Z",
      follow_up_date: null,
      contact_id: 2,
      deal_id: 7,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Activity saved");
  });

  it("closes without saving on Cancel", async () => {
    const { calls } = setup();
    const onOpenChange = vi.fn();
    renderWithApp(<ActivityFormDialog open onOpenChange={onOpenChange} />);

    const form = await dialog("Log activity");
    await userEvent.click(await form.findByRole("button", { name: "Cancel" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.every((c) => c.method === "GET")).toBe(true);
  });
});
