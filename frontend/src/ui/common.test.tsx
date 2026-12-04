import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Empty, EmptyState, Loading, Money, PageHeader } from "./common";
import { RecordActions } from "./RecordActions";
import { SearchInput } from "./SearchInput";

describe("Money", () => {
  it("shows the full amount", () => {
    render(<Money value={1234567} />);
    expect(screen.getByText("$1,234,567")).not.toHaveAttribute("title");
  });

  it("shows a short amount with the full one in a tooltip", () => {
    render(<Money value={1_260_000} short />);
    expect(screen.getByText("$1.3M")).toHaveAttribute("title", "$1,260,000");
  });
});

describe("PageHeader", () => {
  it("shows the title with its subtitle and actions", () => {
    render(
      <PageHeader
        title="Deals"
        sub="3 deals"
        after={<span>Late</span>}
        actions={<button type="button">Add deal</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
    expect(screen.getByText("3 deals")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
  });

  it("shows just the title when there is nothing else", () => {
    const { container } = render(<PageHeader title="Dashboard" />);
    expect(container).toHaveTextContent(/^Dashboard$/);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("placeholders", () => {
  it("shows an empty state with or without a title", () => {
    const { rerender, container } = render(<EmptyState title="Nothing yet">Add one.</EmptyState>);
    expect(container).toHaveTextContent("Nothing yetAdd one.");
    rerender(<EmptyState>Add one.</EmptyState>);
    expect(container).toHaveTextContent(/^Add one\.$/);
  });

  it("announces loading, and shows a dash for a missing value", () => {
    render(
      <>
        <Loading what="Loading deals" />
        <Empty />
      </>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading deals...");
    expect(screen.getByText("-")).toBeInTheDocument();
  });
});

describe("RecordActions", () => {
  it("R-PAGE-4: offers Edit and Delete", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(<RecordActions onEdit={onEdit} onDelete={onDelete} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });
});

describe("SearchInput", () => {
  it("is labelled and reports each change", async () => {
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} label="Search deals" />);
    const box = screen.getByRole("searchbox", { name: "Search deals" });
    expect(box).toHaveAttribute("placeholder", "Search deals");
    await userEvent.type(box, "a");
    expect(onChange).toHaveBeenCalledWith("a");
  });
});
