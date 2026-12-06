import { useApi } from "../../api/hooks";
import type { Me } from "../../api/types";

/** The signed-in person: their id, name and email. */
export function useMe() {
  return useApi<Me>("/me");
}
