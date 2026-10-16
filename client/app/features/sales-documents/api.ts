import type {
  IOutstandingBilling,
  IPaginatedResponse,
  TOutstandingBillingsQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** What the sales documents read from the invoices. */
class SalesInvoicesService extends BaseService<IOutstandingBilling> {
  constructor() {
    super("/billings");
  }

  /** A client's invoices that are not fully paid, oldest first. */
  outstanding(query: TOutstandingBillingsQuery) {
    return this.getAll<IOutstandingBilling>(query, "/outstanding");
  }

  /** The same, a page at a time — for picking among many. */
  outstandingPage(
    query: TOutstandingBillingsQuery & {
      page?: number;
      limit?: number;
      search?: string;
    },
  ) {
    return this.getSingle<IPaginatedResponse<IOutstandingBilling>>(
      query,
      "/outstanding/page",
    );
  }
}

export const salesInvoicesService = new SalesInvoicesService();
