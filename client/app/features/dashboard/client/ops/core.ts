import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { clientDashboardService } from "../api";
import { clientDashboardKeys } from "../query-keys";
import { ClientDashboardView } from "../view/client-dashboard-view";

export const clientDashboardOpsCore = {
  clientDashboard: {
    kind: "query" as const,
    permission: {
      resource: EResource.DASHBOARDS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: clientDashboardKeys.stats,
    invalidateKey: clientDashboardKeys.all,
    fetch: () => clientDashboardService.getStats(),
    component: ClientDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
