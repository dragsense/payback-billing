import {
  EPermissionAction,
  EResource,
  ESubscriptionBillingCurrency,
  type TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { staffDashboardService } from "../api";
import { staffDashboardKeys } from "../query-keys";
import { StaffDashboardView } from "../view/staff-dashboard-view";

export const staffDashboardOpsCore = {
  staffDashboard: {
    kind: "query" as const,
    permission: {
      resource: EResource.DASHBOARDS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: staffDashboardKeys.stats,
    invalidateKey: staffDashboardKeys.all,
    fetch: (params: Record<string, unknown>) =>
      staffDashboardService.getStats({
        from: typeof params.from === "string" ? params.from : undefined,
        to: typeof params.to === "string" ? params.to : undefined,
        currency: Object.values(ESubscriptionBillingCurrency).find(
          (code) => code === params.currency,
        ),
      } satisfies TBusinessDashboardQuery),
    component: StaffDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
