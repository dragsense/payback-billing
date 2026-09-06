import type {
  IClientSubscriptionPlan,
  IPaginatedResponse,
  TClientSubscriptionPlanListQuery,
  TCreateClientSubscriptionPlanData,
  TCreateClientSubscriptionPlanResponse,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientSubscriptionPlansService extends BaseService<
  IClientSubscriptionPlan,
  TCreateClientSubscriptionPlanData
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
}

export const clientSubscriptionPlansService = new ClientSubscriptionPlansService();
