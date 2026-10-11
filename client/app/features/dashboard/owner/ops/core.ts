import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { ownerDashboardService } from "../api";
import { ownerDashboardKeys } from "../query-keys";
import { OwnerDashboardView } from "../view/owner-dashboard-view";

export const ownerDashboardOpsCore = {
  ownerDashboard: {
    kind: "query" as const,
    permission: {
      resource: EResource.DASHBOARDS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: ownerDashboardKeys.stats,
    invalidateKey: ownerDashboardKeys.all,
    fetch: () => ownerDashboardService.getStats(),
    component: OwnerDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
