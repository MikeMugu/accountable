import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { describeContactDelete } from "../features/contacts/describe";
import { describeDealDelete } from "../features/deals/describe";
import { describeOrganizationDelete } from "../features/organizations/describe";
import { mockApi } from "../test/fetchMock";
import { renderWithApp } from "../test/render";
import { ConfirmDelete } from "./ConfirmDelete";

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
    expect(await screen.findByText(/2 contacts and 3 deals will be kept, with no organization\./)).toBeInTheDocument();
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
    expect(await screen.findByText(/1 deal will be kept, with no main contact\. 4 activities will be deleted\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("describes each record type", () => {
    expect(describeOrganizationDelete({ contacts: 0, deals: 0 })).toBe("It has no contacts or deals.");
    expect(describeOrganizationDelete({ contacts: 1, deals: 0 })).toBe("1 contact will be kept, with no organization.");
    expect(describeContactDelete({ deals: 0, activities: 0 })).toBe("It has no deals or activities.");
    expect(describeDealDelete({ activities: 2 })).toBe("2 activities and its stage history will be deleted.");
    expect(describeDealDelete({ activities: 0 })).toBe("Its stage history will be deleted.");
  });
});
