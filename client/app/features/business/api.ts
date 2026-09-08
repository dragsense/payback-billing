import type {
  IBusiness,
  IMessageResponse,
  IPaginatedResponse,
  TBusinessListQuery,
  TCreateBusinessResponse,
  TCreateBusinessWithUserData,
  TGetQuery,
  TUpdateBusinessData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * Shape of `GET /businesses/:id/billing-summary` — fetched as its own op
 * (see `getBusinessBillingSummary` in `ops/detail-core.ts`), not bundled
 * onto the business entity.
 */
export type IBusinessBillingSummary = {
  subscription: {
    id: string;
    planTitle: string;
    isActive: boolean;
    trialEndsAt: string | null;
    accessUntil: string | null;
    price: number | null;
  } | null;
  outstandingBalance: number;
  recentBillings: Array<{
    id: string;
    title: string;
    amount: number;
    status: string;
    issueDate: string;
    dueDate: string;
  }>;
};

class BusinessesService extends BaseService<
  IBusiness,
  TCreateBusinessWithUserData,
  TUpdateBusinessData
> {
  constructor() {
    super("/businesses");
  }

  list(query: Partial<TBusinessListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IBusiness>({
      page,
      limit,
      _relations: ["user"],
      ...rest,
    }) as Promise<
      IPaginatedResponse<
        IBusiness & {
          user?: { firstName?: string; lastName?: string; email?: string } | null;
        }
      >
    >;
  }

  getOne(id: string, query: TGetQuery = {}) {
    return this.getSingle<IBusiness & Record<string, unknown>>(query, `/${id}`);
  }

  getBillingSummary(id: string) {
    return this.getSingle<IBusinessBillingSummary>(undefined, `/${id}/billing-summary`);
  }

  create(body: TCreateBusinessWithUserData) {
    return this.post(body) as Promise<TCreateBusinessResponse>;
  }

  update(id: string, body: TUpdateBusinessData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const businessesService = new BusinessesService();
