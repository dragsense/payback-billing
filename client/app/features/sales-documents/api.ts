import type {
  IOutstandingBilling,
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
}

export const salesInvoicesService = new SalesInvoicesService();
