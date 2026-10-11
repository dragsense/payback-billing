import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TActivateBusinessSubscriptionData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import {
  businessSubscriptionHistoryService,
  businessSubscriptionsService,
} from "../api";
import { businessSubscriptionKeys } from "../query-keys";
import { ActivateSubscriptionModal } from "../form/activate-subscription-modal";

/**
 * Core ops are pure: they define this module's own operations and import
 * nothing from another feature. Anything that needs a second module's ops
 * (a business picker, say) composes them in a page-level ops file.
 */
const refreshSubscription = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusinessSubscription");
  refetchOp(ops, "listBusinessSubscriptionHistory");
  invalidateQueriesKey(businessSubscriptionKeys.all);
};

const EMPTY_PAGE = {
  data: [],
  page: 1,
  limit: 20,
  total: 0,
  lastPage: 1,
  hasNextPage: false,
};

export const businessSubscriptionOpsCore = {
  getBusinessSubscription: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "" },
    queryKey: businessSubscriptionKeys.current,
    invalidateKey: businessSubscriptionKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(null);
      return businessSubscriptionsService.getCurrent(businessId);
    },
    auto: false,
  },
  /** `GET /business-subscription-history` — by `businessId` or `businessSubscriptionId`. */
  listBusinessSubscriptionHistory: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "", page: 1, limit: 20 },
    queryKey: businessSubscriptionKeys.history,
    invalidateKey: businessSubscriptionKeys.histories(),
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      const businessSubscriptionId =
        typeof params.businessSubscriptionId === "string"
          ? params.businessSubscriptionId
          : "";
      if (!businessId && !businessSubscriptionId) {
        return Promise.resolve(EMPTY_PAGE);
      }
      return businessSubscriptionHistoryService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        businessId: businessId || undefined,
        businessSubscriptionId: businessSubscriptionId || undefined,
      });
    },
    auto: false,
  },
  /**
   * `POST /business-subscriptions/activate` — creates the business's
   * subscription, or switches its plan and activates it. The modal reads
   * `businessId` off the payload and only asks which business when missing.
   */
  activateBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessSubscriptionsService.activate(
        body as TActivateBusinessSubscriptionData,
      ),
    component: ActivateSubscriptionModal,
    auto: true,
    onSuccess: refreshSubscription,
  },
  suspendBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionExtraAction.SUSPEND,
    },
    mutate: (vars: unknown) =>
      businessSubscriptionsService.suspend((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshSubscription,
  },
  cancelBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) =>
      businessSubscriptionsService.cancel((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshSubscription,
  },
} satisfies Record<string, OpConfig>;
