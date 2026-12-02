import { useApi } from "../../api/hooks";
import type { Dashboard } from "../../api/types";

export const useDashboard = () => useApi<Dashboard>("/dashboard");
