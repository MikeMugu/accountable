import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TimelineEntry } from "../../api/types";
import { renderWithApp } from "../../test/render";
import { RecentActivity } from "./RecentActivity";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const ada = { id: 1, name: "Ada Lovelace" };
const renewal = { id: 7, name: "Renewal" };

const entry = (key: string, extra: Partial<TimelineEntry>): TimelineEntry => ({
  key,
  kind: "activity",
  id: 1,
  type: "note",
  text: key,
  occurred_at: minutesAgo(5),
  contact: null,
  deal: null,
  ...extra,
});

const entries = [
  entry("Called about pricing", { type: "call", contact: ada, deal: renewal }),
  entry("Renewal moved to Proposal", {
    kind: "event",
    type: "stage_changed",
    contact: ada,
    deal: renewal,
  }),
  entry("Ada became a customer", { kind: "event", type: "became_customer", contact: ada }),
  entry("Ada is no longer a customer", { kind: "event", type: "customer_reverted", contact: ada }),
  entry("Sent the contract", { type: "email", contact: ada, occurred_at: minutesAgo(180) }),
  entry("Loose note", {}),
];

const row = (text: string) =>
  within(screen.getAllByTestId("recent-entry").find((e) => e.textContent?.includes(text))!);

describe("RecentActivity", () => {
  it("R-DASH-7: links each entry to its deal, or to its contact when there is no deal", () => {
    renderWithApp(<RecentActivity entries={entries} />);
    expect(screen.getAllByTestId("recent-entry")).toHaveLength(6);

    // An activity on a deal names the contact too.
    expect(row("Called about pricing").getByRole("link")).toHaveAttribute("href", "/deals/7");
    expect(row("Called about pricing").getByRole("link")).toHaveTextContent(
      "Ada Lovelace · Renewal",
    );
    // A system entry on a deal names only the deal.
    expect(row("Renewal moved to Proposal").getByRole("link")).toHaveTextContent(/^Renewal$/);
    expect(row("Ada became a customer").getByRole("link")).toHaveAttribute("href", "/contacts/1");
    expect(row("Sent the contract").getByText("3h ago")).toBeInTheDocument();
    expect(row("Loose note").queryByRole("link")).toBeNull();
  });

  it("says when nothing has happened yet", () => {
    renderWithApp(<RecentActivity entries={[]} />);
    expect(screen.getByText(/Nothing has happened yet/)).toBeInTheDocument();
    expect(screen.queryByTestId("recent-entry")).toBeNull();
  });
});
