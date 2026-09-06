import type { OpConfig } from "~/ops";
import { clientDashboardService } from "../api";
import { clientDashboardKeys } from "../query-keys";
import { ClientDashboardView } from "../view/client-dashboard-view";

export const clientDashboardOpsCore = {
  clientDashboard: {
    kind: "query" as const,
    initialParams: {},
    queryKey: clientDashboardKeys.stats,
    invalidateKey: clientDashboardKeys.all,
    fetch: () => clientDashboardService.getStats(),
    component: ClientDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
