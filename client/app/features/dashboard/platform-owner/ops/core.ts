import {
  EPermissionAction,
  EResource,
  ESubscriptionBillingCurrency,
  type TPlatformOwnerDashboardQuery,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { platformOwnerDashboardService } from "../api";
import { platformOwnerDashboardKeys } from "../query-keys";
import { PlatformOwnerDashboardView } from "../view/platform-owner-dashboard-view";

export const platformOwnerDashboardOpsCore = {
  platformOwnerDashboard: {
    kind: "query" as const,
    permission: {
      resource: EResource.DASHBOARDS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: platformOwnerDashboardKeys.stats,
    invalidateKey: platformOwnerDashboardKeys.all,
    fetch: (params: Record<string, unknown>) =>
      platformOwnerDashboardService.getStats({
        from: typeof params.from === "string" ? params.from : undefined,
        to: typeof params.to === "string" ? params.to : undefined,
        currency: Object.values(ESubscriptionBillingCurrency).find(
          (code) => code === params.currency,
        ),
      } satisfies TPlatformOwnerDashboardQuery),
    component: PlatformOwnerDashboardView,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
