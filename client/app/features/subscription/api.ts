import type {
  IMessageResponse,
  IPaginatedResponse,
  ISubscription,
  TCreateSubscriptionData,
  TCreateSubscriptionResponse,
  TSubscriptionListQuery,
  TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SubscriptionsService extends BaseService<
  ISubscription,
  TCreateSubscriptionData,
  TUpdateSubscriptionData
> {
  constructor() {
    super("/subscriptions");
  }

  list(query: Partial<TSubscriptionListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ISubscription>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<ISubscription>>;
  }

  getOne(id: string) {
    return this.getSingle<ISubscription>(undefined, `/${id}`);
  }

  create(body: TCreateSubscriptionData) {
    return this.post(body) as Promise<TCreateSubscriptionResponse>;
  }

  update(id: string, body: TUpdateSubscriptionData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

export const subscriptionsService = new SubscriptionsService();
