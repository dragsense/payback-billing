import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TActivateClientSubscriptionData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import {
  clientSubscriptionHistoryService,
  clientSubscriptionsService,
} from "../api";
import { clientSubscriptionKeys } from "../query-keys";
import { AssignSubscriptionModal } from "../form/assign-subscription-modal";

const emptyPage = {
  data: [],
  page: 1,
  limit: 50,
  total: 0,
  lastPage: 1,
  hasNextPage: false,
};

/**
 * Core ops are pure: this module's own operations only, no imports from another
 * feature. Pages compose these with other modules' ops in their own ops file.
 *
 * Unlike a business, a client holds many subscriptions at once — so this is a
 * list, not a single "active" record, and every action is addressed by the
 * subscription's own id.
 */
const refreshSubscriptions = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listClientSubscriptionsForClient");
  refetchOp(ops, "listClientSubscriptionHistory");
  invalidateQueriesKey(clientSubscriptionKeys.all);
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
  /**
   * `clientId` covers every subscription the client holds;
   * `clientClientSubscriptionId` narrows to one subscription's timeline.
   */
  listClientSubscriptionHistory: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { clientId: "", page: 1, limit: 20 },
    queryKey: clientSubscriptionKeys.history,
    invalidateKey: clientSubscriptionKeys.histories(),
    fetch: (params: Record<string, unknown>) => {
      const clientId =
        typeof params.clientId === "string" ? params.clientId : "";
      const clientClientSubscriptionId =
        typeof params.clientClientSubscriptionId === "string"
          ? params.clientClientSubscriptionId
          : "";

      if (!clientId && !clientClientSubscriptionId) {
        return Promise.resolve({ ...emptyPage, limit: 20 });
      }

      return clientSubscriptionHistoryService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        clientId: clientId || undefined,
        clientClientSubscriptionId: clientClientSubscriptionId || undefined,
      });
    },
    auto: false,
  },
  /** `POST /client-subscriptions/activate` — re-activates (client, plan) or creates it. */
  activateClientSubscription: {
    kind: "mutation" as const,
    // Assigning a plan is a create; suspend and cancel below are updates.
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      clientSubscriptionsService.activate(
        body as TActivateClientSubscriptionData,
      ),
    component: AssignSubscriptionModal,
    auto: true,
    onSuccess: refreshSubscriptions,
  },
  suspendClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionExtraAction.SUSPEND,
    },
    mutate: (vars: unknown) =>
      clientSubscriptionsService.suspend((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshSubscriptions,
  },
  cancelClientSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_SUBSCRIPTIONS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) =>
      clientSubscriptionsService.cancel((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshSubscriptions,
  },
} satisfies Record<string, OpConfig>;
