import {
  EPermissionAction,
  EResource,
  ESubscriptionStatus,
  type TCreateSubscriptionData,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { subscriptionsService } from "../api";
import { subscriptionKeys } from "../query-keys";
import { SubscriptionFormModal } from "../form/subscription-form-modal";
import { SubscriptionList } from "../list/subscription-list";
import { SubscriptionPlanField } from "../view/subscription-plan-field";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSubscriptions");
  invalidateQueriesKey(subscriptionKeys.lists());
};

export const subscriptionOpsCore = {
  listSubscriptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: subscriptionKeys.list,
    invalidateKey: subscriptionKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      subscriptionsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search:
          typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
      }),
    component: SubscriptionList,
    auto: false,
  },
  /**
   * Active plans plus their picker UI. Other modules pick this op and mount
   * `SubscriptionPlanField` through `OpsComponent` — they never import the
   * cards or fetch plans themselves (e.g. the activate-subscription modal).
   */
  listSubscriptionPlans: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: subscriptionKeys.plans,
    invalidateKey: subscriptionKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      subscriptionsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        status: ESubscriptionStatus.ACTIVE,
      }),
    component: SubscriptionPlanField,
    auto: false,
  },
  createSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      subscriptionsService.create(body as TCreateSubscriptionData),
    component: SubscriptionFormModal,
    auto: true,
    onSuccess,
  },
  updateSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateSubscriptionData;
      return subscriptionsService.update(id, body);
    },
    component: SubscriptionFormModal,
    auto: true,
    onSuccess,
  },
  deleteSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => subscriptionsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => subscriptionsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
