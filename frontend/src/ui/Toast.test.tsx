import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider, useToast } from "./Toast";

function Buttons() {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast.show("Deal saved")}>
        Save
      </button>
      <button type="button" onClick={() => toast.show("Could not save", "error")}>
        Fail
      </button>
    </>
  );
}

describe("Toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("announces each message politely, then removes it after a few seconds", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Buttons />
      </ToastProvider>,
    );
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");

    act(() => screen.getByRole("button", { name: "Save" }).click());
    act(() => vi.advanceTimersByTime(1000));
    act(() => screen.getByRole("button", { name: "Fail" }).click());
    expect(region).toHaveTextContent("Deal saved");
    expect(region).toHaveTextContent("Could not save");

    act(() => vi.advanceTimersByTime(3600));
    expect(region).not.toHaveTextContent("Deal saved");
    expect(region).toHaveTextContent("Could not save");

    act(() => vi.advanceTimersByTime(1000));
    expect(region).toBeEmptyDOMElement();
  });

  it("does nothing outside a provider", () => {
    render(<Buttons />);
    act(() => screen.getByRole("button", { name: "Save" }).click());
    expect(screen.queryByText("Deal saved")).not.toBeInTheDocument();
  });
});
