import { zodResolver } from "@hookform/resolvers/zod";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { ApiError } from "../../api/client";
import { BAD_EMAIL, REQUIRED } from "../../lib/validation";
import { TextField } from "./fields";
import { RecordForm } from "./RecordForm";

const schema = z.object({
  name: z.string().trim().min(1, REQUIRED),
  email: z.string().refine((v) => v === "" || v.includes("@"), BAD_EMAIL),
});
type Values = z.infer<typeof schema>;

function Harness({ onSubmit }: { onSubmit: (v: Values) => Promise<unknown> }) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "" } });
  return (
    <RecordForm form={form} onSubmit={onSubmit} onCancel={vi.fn()}>
      <TextField name="name" label="Name" />
      <TextField name="email" label="Email" optional />
    </RecordForm>
  );
}

describe("RecordForm", () => {
  it("R-REC-1: shows each error beside its field and focuses the first invalid field", async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/Email/), "nope");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const name = screen.getByLabelText("Name");
    const email = screen.getByLabelText(/Email/);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription(REQUIRED);
    expect(email).toHaveAccessibleDescription(BAD_EMAIL);
    expect(name).toHaveFocus();
  });

  it("R-REC-1: maps the server's field errors onto the fields", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(422, "x", { email: "Enter a valid email address" }));
    render(<Harness onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText(/Email/), "ada@x");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Ada", email: "ada@x" });
    const email = await screen.findByRole("textbox", { name: /Email/, description: "Enter a valid email address" });
    expect(email).toHaveFocus();
  });

  it("shows a general message when the server fails another way", async () => {
    render(<Harness onSubmit={vi.fn().mockRejectedValue(new ApiError(500, "Something went wrong. Try again."))} />);
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
  });
});
