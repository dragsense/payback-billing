import type {
  IPayablesAging,
  ISupplierLedger,
  TPayablesAgingQuery,
  TSupplierLedgerQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Read-only: what is owed is worked out from invoices and payments. */
class PayablesService extends BaseService<IPayablesAging> {
  constructor() {
    super("/payables");
  }

  /** Unpaid invoices by supplier and age. */
  aging(query: TPayablesAgingQuery = {}) {
    return this.getSingle<IPayablesAging>(query, "/aging");
  }

  /** One supplier's ledger with a running balance. */
  ledger(supplierId: string, query: TSupplierLedgerQuery = {}) {
    return this.getSingle<ISupplierLedger>(
      query,
      `/suppliers/${supplierId}/ledger`,
    );
  }
}

export const payablesService = new PayablesService();
