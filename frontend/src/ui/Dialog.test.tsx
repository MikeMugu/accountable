import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "./Dialog";

describe("Dialog", () => {
  it("is named by its title and described by its description", () => {
    render(
      <Dialog open onOpenChange={vi.fn()} title="Log activity" description="Calls, emails or notes">
        <input aria-label="Notes" />
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog", { name: "Log activity" });
    expect(dialog).toHaveAccessibleDescription("Calls, emails or notes");
  });

  it("has no description unless given one, and Escape asks to close", async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange} title="Add deal">
        <input aria-label="Name" />
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Add deal" })).toHaveAccessibleDescription("");
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows nothing when closed", () => {
    render(
      <Dialog open={false} onOpenChange={vi.fn()} title="Add deal">
        <input aria-label="Name" />
      </Dialog>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
