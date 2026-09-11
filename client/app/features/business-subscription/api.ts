import type {
  IBusinessSubscription,
  IBusinessSubscriptionHistory,
  IMessageResponse,
  IPortalAccessStatus,
  IPaginatedResponse,
  TActivateBusinessSubscriptionData,
  TActivateBusinessSubscriptionResponse,
  TBusinessSubscriptionHistoryListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessSubscriptionsService extends BaseService<
  IBusinessSubscription,
  TActivateBusinessSubscriptionData
> {
  constructor() {
    super("/business-subscriptions");
  }

  /** The signed-in business user's portal status (admin / staff / client). */
  getMyPortalStatus() {
    return this.getSingle<IPortalAccessStatus>(undefined, "/me/portal-status");
  }

  /** The business's single subscription (any status), or `null`. */
  getCurrent(businessId: string) {
    return this.getSingle<IBusinessSubscription | null>(
      { businessId },
      "/current",
    );
  }

  /** Creates the business's subscription, or switches its plan and activates it. */
  activate(body: TActivateBusinessSubscriptionData) {
    return this.post<TActivateBusinessSubscriptionResponse>(
      body,
      undefined,
      "/activate",
    );
  }

  suspend(id: string) {
    return this.patch(
      {},
      undefined,
      `/${id}/suspend`,
    ) as Promise<IMessageResponse>;
  }

  cancel(id: string) {
    return this.patch(
      {},
      undefined,
      `/${id}/cancel`,
    ) as Promise<IMessageResponse>;
  }
}

class BusinessSubscriptionHistoryService extends BaseService<IBusinessSubscriptionHistory> {
  constructor() {
    super("/business-subscription-history");
  }

  /** `businessId` spans every subscription; `businessSubscriptionId` narrows to one. */
  list(query: Partial<TBusinessSubscriptionHistoryListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IBusinessSubscriptionHistory>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IBusinessSubscriptionHistory>>;
  }
}

export const businessSubscriptionsService = new BusinessSubscriptionsService();
export const businessSubscriptionHistoryService =
  new BusinessSubscriptionHistoryService();
