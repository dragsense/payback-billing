import type {
  IBilling,
  IPaginatedResponse,
  TBillingListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BillingsService extends BaseService<IBilling> {
  constructor() {
    super("/billings");
  }

  list(query: Partial<TBillingListQuery> = {}) {
    return this.get<IBilling>({
      page: query.page ?? 1,
      limit: query.limit ?? 30,
      ...query,
    }) as Promise<IPaginatedResponse<IBilling>>;
  }
}

export const billingsService = new BillingsService();
