import type { OpConfig } from "~/ops";
import { staffDashboardService } from "../api";
import { staffDashboardKeys } from "../query-keys";
import { StaffDashboardView } from "../view/staff-dashboard-view";

export const staffDashboardOpsCore = {
  staffDashboard: {
    kind: "query" as const,
    initialParams: {},
    queryKey: staffDashboardKeys.stats,
    invalidateKey: staffDashboardKeys.all,
    fetch: () => staffDashboardService.getStats(),
    component: StaffDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
