import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "../api/client";
import { describeContactDelete } from "../features/contacts/describe";
import { describeDealDelete } from "../features/deals/describe";
import { describeOrganizationDelete } from "../features/organizations/describe";
import { mockApi } from "../test/fetchMock";
import { renderWithApp } from "../test/render";
import { ConfirmDelete, plural } from "./ConfirmDelete";

describe("ConfirmDelete", () => {
  it("R-DEL-1: names the record and says what happens to linked records", async () => {
    mockApi({ "GET /api/organizations/4/delete-preview": { contacts: 2, deals: 3 } });
    renderWithApp(
      <ConfirmDelete
        open
        onOpenChange={vi.fn()}
        title="Delete organization?"
        name="Bluefin Analytics"
        previewPath="/organizations/4/delete-preview"
        describe={describeOrganizationDelete}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Delete organization?" })).toBeInTheDocument();
    expect(
      await screen.findByText(/2 contacts and 3 deals will be kept, with no organization\./),
    ).toBeInTheDocument();
    expect(screen.getByText("Bluefin Analytics")).toBeInTheDocument();
  });

  it("Cancel is the default and deleting needs a click", async () => {
    mockApi({ "GET /api/contacts/1/delete-preview": { deals: 1, activities: 4 } });
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    renderWithApp(
      <ConfirmDelete
        open
        onOpenChange={onOpenChange}
        title="Delete contact?"
        name="Ada"
        previewPath="/contacts/1/delete-preview"
        describe={describeContactDelete}
        onConfirm={onConfirm}
      />,
    );
    expect(
      await screen.findByText(
        /1 deal will be kept, with no main contact\. 4 activities will be deleted\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("describes each record type", () => {
    expect(describeOrganizationDelete({ contacts: 0, deals: 0 })).toBe(
      "It has no contacts or deals.",
    );
    expect(describeOrganizationDelete({ contacts: 1, deals: 0 })).toBe(
      "1 contact will be kept, with no organization.",
    );
    expect(describeContactDelete({ deals: 0, activities: 0 })).toBe(
      "It has no deals or activities.",
    );
    expect(describeDealDelete({ activities: 2 })).toBe(
      "2 activities and its stage history will be deleted.",
    );
    expect(describeDealDelete({ activities: 0 })).toBe("Its stage history will be deleted.");
  });

  it("keeps the dialog open and explains when the delete fails", async () => {
    mockApi({ "GET /api/deals/9/delete-preview": { activities: 0 } });
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(404, "That record no longer exists."))
      .mockRejectedValueOnce(new Error("boom"));
    const onOpenChange = vi.fn();
    renderWithApp(
      <ConfirmDelete
        open
        onOpenChange={onOpenChange}
        title="Delete deal?"
        name="Renewal"
        previewPath="/deals/9/delete-preview"
        describe={describeDealDelete}
        onConfirm={onConfirm}
      />,
    );
    await screen.findByText(/Its stage history will be deleted./);
    const deleteButton = screen.getByRole("button", { name: "Delete" });

    await userEvent.click(deleteButton);
    expect(await screen.findByRole("alert")).toHaveTextContent("That record no longer exists.");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(deleteButton).toBeEnabled();

    await userEvent.click(deleteButton);
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
  });

  it("Delete waits for the linked-record check, and a failed check still allows deleting", async () => {
    mockApi({});
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    renderWithApp(
      <ConfirmDelete
        open
        onOpenChange={vi.fn()}
        title="Delete deal?"
        name="Renewal"
        previewPath="/deals/9/delete-preview"
        describe={describeDealDelete}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByText(/Checking linked records.../)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();

    await screen.findByText((_, el) => el?.textContent === "Renewal will be deleted. ");
    expect(screen.queryByText(/Checking linked records/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("Cancel and Escape close without deleting", async () => {
    mockApi({ "GET /api/deals/9/delete-preview": { activities: 0 } });
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    renderWithApp(
      <ConfirmDelete
        open
        onOpenChange={onOpenChange}
        title="Delete deal?"
        name="Renewal"
        previewPath="/deals/9/delete-preview"
        describe={describeDealDelete}
        onConfirm={onConfirm}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenNthCalledWith(1, false);
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("counts in the singular and the plural", () => {
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(0, "deal")).toBe("0 deals");
    expect(plural(2, "activity", "activities")).toBe("2 activities");
  });
});
