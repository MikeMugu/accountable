import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AddedBy } from "./AddedBy";

const added = {
  created_at: "2026-12-04T10:00:00Z",
  created_by_name: "Priya Shah",
  updated_at: "2026-12-04T10:00:00Z",
  updated_by_name: "Priya Shah",
};

describe("AddedBy", () => {
  it("R-WHO-2: always says who added the record and when", () => {
    render(<AddedBy record={added} />);
    expect(screen.getByText(/Added by Priya Shah/)).toHaveTextContent(
      "Added by Priya Shah · Dec 4, 2026",
    );
    expect(screen.queryByText(/Last changed/)).toBeNull();
  });

  it("R-WHO-2: says who last changed it only when it changed since", () => {
    render(
      <AddedBy
        record={{ ...added, updated_at: "2026-12-06T09:30:00Z", updated_by_name: "Sam Lee" }}
      />,
    );
    expect(screen.getByText(/Last changed by/)).toHaveTextContent(
      "Last changed by Sam Lee · Dec 6, 2026",
    );
  });
});
