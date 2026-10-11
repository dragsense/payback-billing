import {
  EPermissionAction,
  EResource,
  type TCreateClientSubscriptionPlanData,
  type TUpdateClientSubscriptionPlanData,
} from "@payback-billing/contracts";
import { CircleCheck, CircleOff, Layers } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { clientSubscriptionPlansService } from "../api";
import { clientSubscriptionPlanKeys } from "../query-keys";
import { ClientSubscriptionPlanFormModal } from "../form/client-subscription-plan-form-modal";
import { ClientSubscriptionPlanList } from "../list/client-subscription-plan-list";
import { ClientSubscriptionPlanField } from "../view/client-subscription-plan-field";

/** Every op the client-plan catalog owns. Pages pick what they need. */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listClientSubscriptionPlans");
  invalidateQueriesKey(clientSubscriptionPlanKeys.lists());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  enabled: params.enabled === true || undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, [
    "billingFrequency",
    "billingCurrency",
    "priceMin",
    "priceMax",
  ]),
});

export const clientSubscriptionPlanOpsCore = {
  listClientSubscriptionPlans: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: clientSubscriptionPlanKeys.list,
    invalidateKey: clientSubscriptionPlanKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      clientSubscriptionPlansService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        clientSubscriptionPlansService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.plans", icon: Layers },
        { key: "enabled", label: "listStats.enabled", icon: CircleCheck },
        { key: "disabled", label: "listStats.disabled", icon: CircleOff },
      ],
    },
    component: ClientSubscriptionPlanList,
    auto: false,
  },
  /**
   * Enabled plans plus their picker UI. Other modules pick this op and mount
   * `ClientSubscriptionPlanField` through `OpsComponent` — they never import
   * the cards or fetch plans themselves (e.g. the assign-subscription modal).
   */
  listClientSubscriptionPlanOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: clientSubscriptionPlanKeys.options,
    invalidateKey: clientSubscriptionPlanKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      clientSubscriptionPlansService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        enabled: true,
      }),
    component: ClientSubscriptionPlanField,
    auto: false,
  },
  createClientSubscriptionPlan: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      clientSubscriptionPlansService.create(
        body as TCreateClientSubscriptionPlanData,
      ),
    component: ClientSubscriptionPlanFormModal,
    auto: true,
    onSuccess,
  },
  updateClientSubscriptionPlan: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TUpdateClientSubscriptionPlanData;
      return clientSubscriptionPlansService.update(id, body);
    },
    component: ClientSubscriptionPlanFormModal,
    auto: true,
    onSuccess,
  },
  deleteClientSubscriptionPlan: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => clientSubscriptionPlansService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreClientSubscriptionPlan: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => clientSubscriptionPlansService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
