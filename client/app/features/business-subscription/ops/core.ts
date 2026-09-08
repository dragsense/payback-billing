import {
  EPermissionAction,
  EResource,
  type TCreateBusinessSubscriptionData,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { businessSubscriptionsService } from "../api";
import { businessSubscriptionKeys } from "../query-keys";
import { ActivateSubscriptionModal } from "../form/activate-subscription-modal";

export const businessSubscriptionOpsCore = {
  getActiveBusinessSubscription: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "" },
    queryKey: businessSubscriptionKeys.active,
    invalidateKey: businessSubscriptionKeys.lists(),
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(null);
      return businessSubscriptionsService.getActive(businessId);
    },
    auto: false,
  },
  activateBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessSubscriptionsService.create(
        body as TCreateBusinessSubscriptionData,
      ),
    component: ActivateSubscriptionModal,
    auto: true,
  },
  removeBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return businessSubscriptionsService.remove(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
