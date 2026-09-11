import type {
  IClientSubscriptionPlan,
  IPaginatedResponse,
  TClientSubscriptionPlanListQuery,
  TCreateClientSubscriptionPlanData,
  TCreateClientSubscriptionPlanResponse,
  TUpdateClientSubscriptionPlanData,
  IMessageResponse,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientSubscriptionPlansService extends BaseService<
  IClientSubscriptionPlan,
  TCreateClientSubscriptionPlanData,
  TUpdateClientSubscriptionPlanData
> {
  constructor() {
    super("/client-subscription-plans");
  }

  list(query: Partial<TClientSubscriptionPlanListQuery> = {}) {
    const { page = 1, limit = 50, ...rest } = query;
    return this.get<IClientSubscriptionPlan>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClientSubscriptionPlan>>;
  }

  create(body: TCreateClientSubscriptionPlanData) {
    return this.post(body) as Promise<TCreateClientSubscriptionPlanResponse>;
  }

  update(id: string, body: TUpdateClientSubscriptionPlanData) {
    return this.patch<TCreateClientSubscriptionPlanResponse>(
      body,
      undefined,
      `/${id}`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

export const clientSubscriptionPlansService = new ClientSubscriptionPlansService();
