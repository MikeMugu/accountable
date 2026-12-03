import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addDays, format } from "date-fns";
import { describe, expect, it, vi } from "vitest";

import type { FollowUp } from "../../api/types";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { TodayPanel } from "./TodayPanel";

const day = (offset: number) => format(addDays(new Date(), offset), "yyyy-MM-dd");

const followUp = (id: number, offset: number, extra: Partial<FollowUp> = {}): FollowUp => ({
  id,
  type: "call",
  description: `Follow-up ${id}`,
  follow_up_date: day(offset),
  days_overdue: Math.max(0, -offset),
  contact: null,
  deal: null,
  ...extra,
});

const overdue = [
  followUp(1, -6, { description: "Chase the signature", deal: { id: 7, name: "Renewal" } }),
];
const upcoming = [
  followUp(2, 0, { description: "Call Ada", contact: { id: 1, name: "Ada Lovelace" } }),
  followUp(3, 1, { description: "Send the deck", type: "email" }),
  followUp(4, 5, { description: "Check in", type: "note" }),
];

const task = (text: string) =>
  within(screen.getAllByTestId("follow-up").find((t) => t.textContent?.includes(text))!);

describe("TodayPanel", () => {
  it("R-DASH-6: lists overdue follow-ups, then the week ahead, each with when it's due", () => {
    renderWithApp(<TodayPanel overdue={overdue} upcoming={upcoming} />);
    expect(screen.getByTestId("overdue-count")).toHaveTextContent("1");
    expect(screen.getAllByTestId("follow-up").map((t) => t.textContent)).toEqual([
      expect.stringContaining("Chase the signature"),
      expect.stringContaining("Call Ada"),
      expect.stringContaining("Send the deck"),
      expect.stringContaining("Check in"),
    ]);
    expect(task("Chase the signature").getByText("6d late")).toBeInTheDocument();
    expect(task("Call Ada").getByText("Today")).toBeInTheDocument();
    expect(task("Send the deck").getByText("Tomorrow")).toBeInTheDocument();
    expect(task("Check in").getByText(format(addDays(new Date(), 5), "MMM d"))).toBeInTheDocument();
  });

  it("R-DASH-6: links each follow-up to its deal or contact", () => {
    renderWithApp(<TodayPanel overdue={overdue} upcoming={upcoming} />);
    expect(task("Chase the signature").getByRole("link", { name: "Renewal" })).toHaveAttribute(
      "href",
      "/deals/7",
    );
    expect(task("Call Ada").getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "/contacts/1",
    );
    expect(task("Check in").queryByRole("link")).toBeNull();
  });

  it("says when there is nothing overdue or due this week", () => {
    renderWithApp(<TodayPanel overdue={[]} upcoming={[]} />);
    expect(screen.getByTestId("overdue-count")).toHaveTextContent("0");
    expect(screen.getByText("Nothing overdue.")).toBeInTheDocument();
    expect(screen.getByText("Nothing due this week.")).toBeInTheDocument();
  });

  it("R-ACT-5: ticking a follow-up marks it done", async () => {
    const { calls } = mockApi({ "PATCH /api/activities/1": { id: 1 } });
    renderWithApp(<TodayPanel overdue={overdue} upcoming={[]} />);

    const box = screen.getByRole("checkbox", { name: "Mark done: Chase the signature" });
    await userEvent.click(box);

    expect(box).toBeChecked();
    expect(box).toBeDisabled();
    await vi.waitFor(() =>
      expect(calls).toContainEqual({
        method: "PATCH",
        path: "/api/activities/1",
        body: { done: true },
      }),
    );
  });

  it("R-ACT-5: unticks the follow-up again if marking it done fails", async () => {
    mockApi({ "PATCH /api/activities/1": () => ({ status: 500 }) });
    renderWithApp(<TodayPanel overdue={overdue} upcoming={[]} />);

    const box = screen.getByRole("checkbox", { name: "Mark done: Chase the signature" });
    await userEvent.click(box);

    await vi.waitFor(() => expect(box).not.toBeChecked());
    expect(box).toBeEnabled();
  });

  it("opens the form to log an activity", async () => {
    mockApi({ "GET /api/contacts": [], "GET /api/deals": [] });
    renderWithApp(<TodayPanel overdue={[]} upcoming={[]} />);

    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  });
});
