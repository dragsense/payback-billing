import {
  EPermissionAction,
  EResource,
  ESubscriptionBillingCurrency,
  type TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { businessDashboardService } from "../api";
import { businessDashboardKeys } from "../query-keys";
import { BusinessDashboardView } from "../view/business-dashboard-view";

export const businessDashboardOpsCore = {
  businessDashboard: {
    kind: "query" as const,
    permission: {
      resource: EResource.DASHBOARDS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: businessDashboardKeys.stats,
    invalidateKey: businessDashboardKeys.all,
    fetch: (params: Record<string, unknown>) =>
      businessDashboardService.getStats({
        from: typeof params.from === "string" ? params.from : undefined,
        to: typeof params.to === "string" ? params.to : undefined,
        currency: Object.values(ESubscriptionBillingCurrency).find(
          (code) => code === params.currency,
        ),
      } satisfies TBusinessDashboardQuery),
    component: BusinessDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
