import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { get } from "../../api/client";
import { mockApi } from "../../test/fetchMock";
import { renderWithApp } from "../../test/render";
import { setSessionState, signIn, start } from "../../test/session";
import { AuthGate } from "./AuthGate";

function renderGate(route = "/deals/7") {
  return renderWithApp(
    <AuthGate>
      <Routes>
        <Route path="/deals/:id" element={<h1>Deal page</h1>} />
      </Routes>
    </AuthGate>,
    { route },
  );
}

describe("AuthGate", () => {
  it("reads the saved session when it starts, showing nothing meanwhile", () => {
    setSessionState({ status: "loading" });
    renderGate();
    expect(start).toHaveBeenCalled();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByLabelText("Email")).toBeNull();
  });

  it("R-AUTH-1: signed in, shows the page for the address", () => {
    renderGate();
    expect(screen.getByRole("heading", { name: "Deal page" })).toBeInTheDocument();
  });

  it("R-AUTH-1: signed out, shows the sign-in screen, then that page after signing in", async () => {
    setSessionState({ status: "signed-out", ended: false });
    signIn.mockImplementationOnce(async () => {
      setSessionState({ status: "signed-in" });
      return "ok";
    });
    renderGate();
    expect(screen.queryByRole("heading", { name: "Deal page" })).toBeNull();
    await userEvent.type(screen.getByLabelText("Email"), "test.user@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Deal page" })).toBeInTheDocument();
  });

  it("R-AUTH-5: a 401 brings back the sign-in screen with the session message", async () => {
    mockApi({ "GET /api/deals/7": () => ({ status: 401, body: { detail: "Not signed in" } }) });
    renderGate();
    await act(async () => {
      await get("/deals/7").catch(() => {});
    });
    expect(await screen.findByText("Your session has ended. Sign in again.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Deal page" })).toBeNull();
  });

  it("R-AUTH-6: clears every cached screen when signed out", async () => {
    const { client } = renderGate();
    client.setQueryData(["/deals/7"], { name: "Secret deal" });
    act(() => setSessionState({ status: "signed-out", ended: false }));
    expect(client.getQueryData(["/deals/7"])).toBeUndefined();
  });
});
