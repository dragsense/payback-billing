import type {
  IClientLedger,
  IReceivablesAging,
  TClientLedgerQuery,
  TReceivablesAgingQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Read-only: what is owed is worked out from the invoices and what was paid on them. */
class ReceivablesService extends BaseService<IReceivablesAging> {
  constructor() {
    super("/receivables");
  }

  /** Unpaid invoices by client and age. */
  aging(query: Partial<TReceivablesAgingQuery> = {}) {
    return this.getSingle<IReceivablesAging>(query, "/aging");
  }

  /** One client's ledger with a running balance. */
  ledger(companyId: string, query: TClientLedgerQuery = {}) {
    return this.getSingle<IClientLedger>(
      query,
      `/companies/${companyId}/ledger`,
    );
  }
}

export const receivablesService = new ReceivablesService();
