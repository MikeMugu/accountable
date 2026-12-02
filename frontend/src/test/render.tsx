import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import { makeQueryClient } from "../api/hooks";
import { ToastProvider } from "../ui/Toast";

/** Render with the app's providers. Returns the query client so tests can seed or read the cache. */
export function renderWithApp(ui: ReactElement, { route = "/" } = {}) {
  const client = makeQueryClient();
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}
