import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DealRow } from "../../api/types";
import { DealCard } from "./DealCard";
import { StageBar } from "./StageBar";

const deal = (extra: Partial<DealRow> = {}): DealRow => ({
  id: 1,
  name: "Acme renewal",
  stage: "proposal",
  value: 48000,
  probability: 40,
  close_date: "2027-01-15",
  position: 0,
  furthest_stage: "proposal",
  organization_id: 1,
  contact_id: 1,
  created_at: "",
  updated_at: "",
  organization_name: "Acme Corp",
  contact_name: "Ada Lovelace",
  is_late: false,
  ...extra,
});

describe("DealCard (R-PIPE-2)", () => {
  it("shows an open deal's name, organization, value, contact, close date and probability", () => {
    render(<DealCard deal={deal()} />);
    expect(screen.getByText("Acme renewal")).toBeInTheDocument();
    expect(screen.getByText("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText("$48k")).toBeInTheDocument();
    expect(screen.getByTitle("Ada Lovelace")).toHaveTextContent("AL");
    expect(screen.getByText("Jan 15")).toBeInTheDocument();
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  it("marks a late deal", () => {
    render(<DealCard deal={deal({ close_date: "2026-01-10", is_late: true })} />);
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("Jan 10")).toBeInTheDocument();
  });

  it("says when an open deal has no organization, contact or close date", () => {
    render(
      <DealCard deal={deal({ organization_name: null, contact_name: null, close_date: null })} />,
    );
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.getByText("No date")).toBeInTheDocument();
    expect(screen.queryByText("AL")).not.toBeInTheDocument();
  });

  it("shows a closed deal compactly, with its close date and no probability", () => {
    render(<DealCard deal={deal({ stage: "won", probability: 100, close_date: "2026-11-02" })} />);
    expect(screen.getByText("Nov 2")).toBeInTheDocument();
    expect(screen.queryByText("100%")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Ada Lovelace")).not.toBeInTheDocument();
  });

  it("says when a closed deal has no close date", () => {
    render(<DealCard deal={deal({ stage: "lost", probability: 0, close_date: null })} />);
    expect(screen.getByText("No date")).toBeInTheDocument();
  });
});

describe("StageBar", () => {
  const segments = [
    { stage: "new" as const, value: 30000 },
    { stage: "qualified" as const, value: 0 },
    { stage: "proposal" as const, value: 1200000 },
  ];

  it("labels each stage that has value, and leaves out empty stages", () => {
    render(<StageBar segments={segments} />);
    expect(screen.getByRole("img", { name: "Open pipeline by stage" })).toBeInTheDocument();
    expect(screen.getByText("New $30k")).toBeInTheDocument();
    expect(screen.getByText("Proposal $1.2M")).toBeInTheDocument();
    expect(screen.queryByText(/Qualified/)).not.toBeInTheDocument();
  });

  it("can hide the labels", () => {
    render(<StageBar segments={segments} labels={false} />);
    expect(screen.getByRole("img", { name: "Open pipeline by stage" })).toBeInTheDocument();
    expect(screen.queryByText("New $30k")).not.toBeInTheDocument();
  });
});
