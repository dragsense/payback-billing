import type { OpConfig } from "~/ops";
import { businessDashboardService } from "../api";
import { businessDashboardKeys } from "../query-keys";
import { BusinessDashboardView } from "../view/business-dashboard-view";

export const businessDashboardOpsCore = {
  businessDashboard: {
    kind: "query" as const,
    initialParams: {},
    queryKey: businessDashboardKeys.stats,
    invalidateKey: businessDashboardKeys.all,
    fetch: () => businessDashboardService.getStats(),
    component: BusinessDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
