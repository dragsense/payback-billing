import type {
  IBusinessSubscription,
  IMessageResponse,
  IPaginatedResponse,
  TBusinessSubscriptionListQuery,
  TCreateBusinessSubscriptionData,
  TCreateBusinessSubscriptionResponse,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessSubscriptionsService extends BaseService<
  IBusinessSubscription,
  TCreateBusinessSubscriptionData
> {
  constructor() {
    super("/business-subscriptions");
  }

  list(query: Partial<TBusinessSubscriptionListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IBusinessSubscription>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IBusinessSubscription>>;
  }

  create(body: TCreateBusinessSubscriptionData) {
    return this.post(body) as Promise<TCreateBusinessSubscriptionResponse>;
  }

  getActive(businessId: string) {
    return this.getSingle<IBusinessSubscription | null>(
      { businessId },
      "/active",
    );
  }

  activate(id: string, body: { includeIntegrationFee?: boolean } = {}) {
    return this.patch(
      body,
      undefined,
      `/${id}/activate`,
    ) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const businessSubscriptionsService = new BusinessSubscriptionsService();
