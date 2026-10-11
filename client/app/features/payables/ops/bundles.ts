import { pickOps, type OpConfig } from "~/ops";
import { payableOpsCore } from "./core";

/** The op that opens a supplier's ledger. */
export const SUPPLIER_LEDGER_OP = "getSupplierLedger";

/**
 * The supplier ledger and its modal, for a page that lists suppliers and wants
 * a "Ledger" button on each — the suppliers page lists this bundle.
 */
export const supplierLedgerOps = (): Record<string, OpConfig> =>
  pickOps(payableOpsCore, [SUPPLIER_LEDGER_OP]);
