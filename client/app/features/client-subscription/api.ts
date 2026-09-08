import type {
  IClientSubscription,
  IMessageResponse,
  IPaginatedResponse,
  TActivateClientSubscriptionData,
  TClientSubscriptionListQuery,
  TCreateClientSubscriptionData,
  TCreateClientSubscriptionResponse,
  TUpgradeClientSubscriptionData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientSubscriptionsService extends BaseService<
  IClientSubscription,
  TCreateClientSubscriptionData
> {
  constructor() {
    super("/client-subscriptions");
  }

  list(query: Partial<TClientSubscriptionListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IClientSubscription>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClientSubscription>>;
  }

  create(body: TCreateClientSubscriptionData) {
    return this.post(body) as Promise<TCreateClientSubscriptionResponse>;
  }

  activate(
    id: string,
    body: TActivateClientSubscriptionData = { includeSignupFee: false },
  ) {
    return this.patch(body, undefined, `/${id}/activate`) as Promise<IMessageResponse>;
  }

  upgrade(id: string, body: TUpgradeClientSubscriptionData) {
    return this.patch(body, undefined, `/${id}/upgrade`) as Promise<IMessageResponse>;
  }

  cancel(id: string) {
    return this.patch({}, undefined, `/${id}/cancel`) as Promise<IMessageResponse>;
  }

  suspend(id: string) {
    return this.patch({}, undefined, `/${id}/suspend`) as Promise<IMessageResponse>;
  }

  expire(id: string) {
    return this.patch({}, undefined, `/${id}/expire`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  /** Assign then activate in one admin action (create never auto-activates). */
  async assignAndActivate(
    body: TCreateClientSubscriptionData,
  ): Promise<IMessageResponse> {
    const created = await this.create(body);
    return this.activate(created.id, {
      includeSignupFee: body.includeSignupFee,
    });
  }
}

export const clientSubscriptionsService = new ClientSubscriptionsService();
