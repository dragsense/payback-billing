import {
  EPermissionAction,
  EResource,
  ESubscriptionStatus,
  type TCreateSubscriptionData,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { CircleCheck, CircleOff, Layers, TimerOff } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { subscriptionsService } from "../api";
import { subscriptionKeys } from "../query-keys";
import { SubscriptionFormModal } from "../form/subscription-form-modal";
import { SubscriptionList } from "../list/subscription-list";
import { SubscriptionPlanField } from "../view/subscription-plan-field";
import { SubscriptionViewModal } from "../view/subscription-view-modal";

/** `open({ id })` payload for `getSubscription`. */
const payloadId = (payload: unknown) =>
  payload && typeof payload === "object" && "id" in payload
    ? String((payload as { id: unknown }).id)
    : "";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSubscriptions");
  invalidateQueriesKey(subscriptionKeys.lists());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["status", "billingCurrency", "priceMin", "priceMax"]),
});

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
      subscriptionsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        subscriptionsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.plans", icon: Layers },
        { key: "active", label: "listStats.active", icon: CircleCheck },
        { key: "inactive", label: "listStats.inactive", icon: CircleOff },
        { key: "expired", label: "listStats.expired", icon: TimerOff },
      ],
    },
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
  /**
   * `GET /subscriptions/:id` — opened with `open({ id })`, idle while closed.
   * Read-only: the list has the row already, but reading again means the modal
   * never shows a plan someone else has since edited.
   */
  getSubscription: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    queryKey: (_params: Record<string, unknown>, payload?: unknown) =>
      subscriptionKeys.detail(payloadId(payload)),
    invalidateKey: subscriptionKeys.all,
    fetch: (_params: Record<string, unknown>, payload?: unknown) => {
      const id = payloadId(payload);
      return id ? subscriptionsService.getOne(id) : Promise.resolve(null);
    },
    component: SubscriptionViewModal,
    auto: true,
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
