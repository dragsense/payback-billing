import {
  EPermissionAction,
  EResource,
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
import { CreateSubscriptionModal } from "../form/create-subscription-modal";
import { EditSubscriptionModal } from "../form/edit-subscription-modal";
import { SubscriptionList } from "../list/subscription-list";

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
      }),
    component: SubscriptionList,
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
    component: CreateSubscriptionModal,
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
    component: EditSubscriptionModal,
    auto: true,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
