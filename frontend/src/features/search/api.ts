import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { get } from "../../api/client";
import type { SearchResults } from "../../api/types";

/** Up to 5 organizations, contacts and deals matching the text, cached by query (R-SRCH-1). */
export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["/search", q],
    queryFn: () => get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length > 0,
    // Keep showing the last results while the next ones load, so the list doesn't flicker.
    placeholderData: keepPreviousData,
  });
}
