import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { signIn } from "../../test/session";
import { SignInPage } from "./SignInPage";

async function fillIn(email = "priya@example.com", password = "secret") {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("SignInPage", () => {
  it("R-AUTH-2: shows the brand, the form and who to ask for an account", () => {
    render(<SignInPage />);
    expect(screen.getByText("Your team's sales CRM")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(
      screen.getByText("Need an account? Ask whoever runs Accountable for your team."),
    ).toBeInTheDocument();
  });

  it("puts the focus in the email field", () => {
    render(<SignInPage />);
    expect(screen.getByLabelText("Email")).toHaveFocus();
  });

  it("R-AUTH-2: signs in with the email and password", async () => {
    render(<SignInPage />);
    await fillIn(" priya@example.com ", "secret");
    expect(signIn).toHaveBeenCalledWith("priya@example.com", "secret");
  });

  it("R-AUTH-2: a wrong email or password gets a message and clears the password", async () => {
    signIn.mockResolvedValueOnce("wrong");
    render(<SignInPage />);
    await fillIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveValue("priya@example.com");
  });

  it("says when the sign-in service can't be reached", async () => {
    signIn.mockResolvedValueOnce("offline");
    render(<SignInPage />);
    await fillIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can't reach the sign-in service. Check your internet connection.",
    );
  });

  it("disables the button while it waits", async () => {
    let finish: (result: "wrong") => void = () => {};
    signIn.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    render(<SignInPage />);
    await fillIn();
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    finish("wrong");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("R-AUTH-5: says when the session ended", () => {
    render(<SignInPage ended />);
    expect(screen.getByRole("status")).toHaveTextContent("Your session has ended. Sign in again.");
  });
});
