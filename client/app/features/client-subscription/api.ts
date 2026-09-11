import type {
  IClientSubscription,
  IClientSubscriptionHistory,
  IMessageResponse,
  IPaginatedResponse,
  TActivateClientSubscriptionData,
  TActivateClientSubscriptionResponse,
  TClientSubscriptionHistoryListQuery,
  TClientSubscriptionListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientSubscriptionsService extends BaseService<
  IClientSubscription,
  TActivateClientSubscriptionData
> {
  constructor() {
    super("/client-subscriptions");
  }

  /** A client may hold several subscriptions — filter by `clientId` / `status`. */
  list(query: Partial<TClientSubscriptionListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IClientSubscription>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClientSubscription>>;
  }

  /** Re-activates the (client, plan) subscription, or creates it active. */
  activate(body: TActivateClientSubscriptionData) {
    return this.post<TActivateClientSubscriptionResponse>(
      body,
      undefined,
      "/activate",
    );
  }

  cancel(id: string) {
    return this.patch({}, undefined, `/${id}/cancel`) as Promise<IMessageResponse>;
  }

  suspend(id: string) {
    return this.patch({}, undefined, `/${id}/suspend`) as Promise<IMessageResponse>;
  }
}

class ClientSubscriptionHistoryService extends BaseService<IClientSubscriptionHistory> {
  constructor() {
    super("/client-subscription-history");
  }

  /** `clientId` spans every subscription; `clientClientSubscriptionId` narrows to one. */
  list(query: Partial<TClientSubscriptionHistoryListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IClientSubscriptionHistory>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClientSubscriptionHistory>>;
  }
}

export const clientSubscriptionsService = new ClientSubscriptionsService();
export const clientSubscriptionHistoryService =
  new ClientSubscriptionHistoryService();
