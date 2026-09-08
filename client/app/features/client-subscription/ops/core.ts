import {
  EPermissionAction,
  EResource,
  type TActivateClientSubscriptionData,
  type TCreateClientSubscriptionData,
  type TUpgradeClientSubscriptionData,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { clientSubscriptionsService } from "../api";
import { clientSubscriptionKeys } from "../query-keys";

const emptyPage = {
  data: [],
  page: 1,
  limit: 50,
  total: 0,
  lastPage: 1,
  hasNextPage: false,
};

export const clientSubscriptionOpsCore = {
  listClientSubscriptionsForClient: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { clientId: "", page: 1, limit: 50 },
    queryKey: clientSubscriptionKeys.list,
    invalidateKey: clientSubscriptionKeys.lists(),
    fetch: (params: Record<string, unknown>) => {
      const clientId =
        typeof params.clientId === "string" ? params.clientId : "";
      if (!clientId) return Promise.resolve(emptyPage);
      return clientSubscriptionsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 50),
        clientId,
      });
    },
    auto: false,
  },
  assignClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      clientSubscriptionsService.assignAndActivate(
        body as TCreateClientSubscriptionData,
      ),
    auto: true,
  },
  activateClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } &
        TActivateClientSubscriptionData;
      return clientSubscriptionsService.activate(id, body);
    },
    auto: false,
  },
  upgradeClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } &
        TUpgradeClientSubscriptionData;
      return clientSubscriptionsService.upgrade(id, body);
    },
    auto: false,
  },
  cancelClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return clientSubscriptionsService.cancel(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
  },
  suspendClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return clientSubscriptionsService.suspend(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
  },
  expireClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return clientSubscriptionsService.expire(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
  },
  removeClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return clientSubscriptionsService.remove(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
