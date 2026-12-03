import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { filterByStatus, StatusFilter } from "../features/contacts/ContactsPage";
import type { ContactStatus } from "../lib/stages";
import { DataTable } from "./DataTable";
import { recordColumnHelper } from "./tableFeatures";

type Row = { id: number; name: string; city: string | null; status: ContactStatus; score: number };

const rows: Row[] = [
  { id: 1, name: "Ada Lovelace", city: "London", status: "lead", score: 30 },
  { id: 2, name: "Grace Hopper", city: "New York", status: "customer", score: 10 },
  { id: 3, name: "Alan Turing", city: null, status: "qualified", score: 20 },
  { id: 4, name: "Katherine Johnson", city: "Hampton", status: "lead", score: 40 },
];

const col = recordColumnHelper<Row>();
const columns = col.columns([
  col.accessor("name", { header: "Name" }),
  col.accessor((r) => r.city ?? "", { id: "city", header: "City" }),
  col.accessor("score", { header: "Score", enableGlobalFilter: false, meta: { numeric: true } }),
]);

function Harness({ onOpen = vi.fn() }: { onOpen?: (r: Row) => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ContactStatus | "all">("all");
  return (
    <>
      <input aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <StatusFilter value={status} onChange={setStatus} />
      <DataTable
        data={filterByStatus(rows, status)}
        columns={columns}
        search={search}
        label="People"
        rowName={(r) => r.name}
        onOpen={onOpen}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        empty="Nobody yet."
      />
    </>
  );
}

const names = () =>
  within(screen.getByRole("table", { name: "People" }))
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]!.textContent);

describe("DataTable", () => {
  it("R-TBL-1: search matches any text column, ignoring case", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Search"), "LON");
    expect(names()).toEqual(["Ada Lovelace"]);
    await userEvent.clear(screen.getByLabelText("Search"));
    await userEvent.type(screen.getByLabelText("Search"), "hampton");
    expect(names()).toEqual(["Katherine Johnson"]);
  });

  it("R-TBL-1: numeric columns are not searched, and no match says so", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Search"), "40");
    expect(names()).toEqual([]);
    expect(screen.getByText('Nothing matches "40".')).toBeInTheDocument();
  });

  it("R-TBL-2: clicking a heading sorts, clicking again reverses, with an arrow", async () => {
    render(<Harness />);
    const heading = screen.getByRole("columnheader", { name: "Name" });
    await userEvent.click(within(heading).getByRole("button"));
    expect(names()).toEqual(["Ada Lovelace", "Alan Turing", "Grace Hopper", "Katherine Johnson"]);
    expect(heading).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(within(heading).getByRole("button"));
    expect(names()).toEqual(["Katherine Johnson", "Grace Hopper", "Alan Turing", "Ada Lovelace"]);
    expect(heading).toHaveAttribute("aria-sort", "descending");

    await userEvent.click(
      within(screen.getByRole("columnheader", { name: "Score" })).getByRole("button"),
    );
    expect(names()).toEqual(["Grace Hopper", "Alan Turing", "Ada Lovelace", "Katherine Johnson"]);
  });

  it("R-TBL-5: the status filter works together with the search", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Lead" }));
    expect(names()).toEqual(["Ada Lovelace", "Katherine Johnson"]);
    await userEvent.type(screen.getByLabelText("Search"), "kath");
    expect(names()).toEqual(["Katherine Johnson"]);
    await userEvent.click(screen.getByRole("button", { name: "Customer" }));
    expect(names()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    expect(names()).toEqual(["Katherine Johnson"]);
  });

  it("R-TBL-3 and R-TBL-4: rows open on click, and edit and delete don't open the row", async () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit Grace Hopper" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete Grace Hopper" }));
    expect(onOpen).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText("Grace Hopper"));
    expect(onOpen).toHaveBeenCalledWith(rows[1]);
  });

  it("R-TBL-4: Enter on a focused row opens it, but Enter on its edit button only edits", async () => {
    const onOpen = vi.fn();
    const onEdit = vi.fn();
    render(
      <DataTable
        data={rows}
        columns={columns}
        search=""
        label="People"
        rowName={(r) => r.name}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={vi.fn()}
        empty="Nobody yet."
      />,
    );
    screen.getByRole("button", { name: "Edit Alan Turing" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onEdit).toHaveBeenCalledWith(rows[2]);
    expect(onOpen).not.toHaveBeenCalled();

    screen.getByText("Alan Turing").closest("tr")!.focus();
    await userEvent.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledWith(rows[2]);
  });

  it("starts in the given order and shows the empty message when there are no rows", () => {
    const props = {
      columns,
      search: "",
      label: "People",
      rowName: (r: Row) => r.name,
      onOpen: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
      empty: "Nobody yet.",
    };
    const { unmount } = render(
      <DataTable {...props} data={rows} initialSort={[{ id: "score", desc: true }]} />,
    );
    expect(names()).toEqual(["Katherine Johnson", "Ada Lovelace", "Alan Turing", "Grace Hopper"]);
    expect(screen.getByRole("columnheader", { name: "Score" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    unmount();

    render(<DataTable {...props} data={[]} />);
    expect(screen.getByText("Nobody yet.")).toBeInTheDocument();
  });
  it("R-TBL-2: text sorts ignoring case", async () => {
    const mixedCase: Row[] = [
      { id: 1, name: "beta Labs", city: null, status: "lead", score: 1 },
      { id: 2, name: "Alpha Co", city: null, status: "lead", score: 2 },
      { id: 3, name: "Gamma Inc", city: null, status: "lead", score: 3 },
    ];
    render(
      <DataTable
        data={mixedCase}
        columns={columns}
        search=""
        label="People"
        rowName={(r) => r.name}
        onOpen={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        empty="Nobody yet."
      />,
    );
    const heading = screen.getByRole("columnheader", { name: "Name" });
    await userEvent.click(within(heading).getByRole("button"));
    expect(names()).toEqual(["Alpha Co", "beta Labs", "Gamma Inc"]);
  });
});
