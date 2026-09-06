import { EPermissionAction, EResource } from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { clientsService } from "../api";
import { clientKeys } from "../query-keys";
import { clientSubscriptionsService } from "~/features/client-subscription/api";
import { clientSubscriptionKeys } from "~/features/client-subscription/query-keys";
import { AssignSubscriptionModal } from "../form/assign-subscription-modal";
import { ClientDetail } from "../view/client-detail";

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getClient");
  refetchOp(ops, "listClientSubscriptionsForClient");
  invalidateQueriesKey(clientKeys.all);
  invalidateQueriesKey(clientSubscriptionKeys.lists());
};

export const clientDetailOpsCore = {
  getClient: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientKeys.detail(String(params.id ?? "")),
    invalidateKey: clientKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return clientsService.getOne(id);
    },
    component: ClientDetail,
    auto: false,
  },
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
      if (!clientId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 50,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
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
        body as Parameters<typeof clientSubscriptionsService.assignAndActivate>[0],
      ),
    component: AssignSubscriptionModal,
    auto: true,
    onSuccess: refreshDetail,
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
    confirm: {
      tone: "destructive" as const,
    },
    auto: false,
    onSuccess: refreshDetail,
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
    confirm: {
      tone: "destructive" as const,
    },
    auto: false,
    onSuccess: refreshDetail,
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
    confirm: {
      tone: "destructive" as const,
    },
    auto: false,
    onSuccess: refreshDetail,
  },
} satisfies Record<string, OpConfig>;
