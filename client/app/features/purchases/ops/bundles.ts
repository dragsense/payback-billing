import { pickOps, type OpConfig } from "~/ops";
import { purchaseOpsCore } from "./core";

/** The op a supplier payment reads a supplier's unpaid invoices from. */
export const OUTSTANDING_PURCHASES_OP = "listOutstandingPurchases";

/**
 * A supplier's unpaid invoices, for the supplier payment form to allocate
 * against. The payments page lists this bundle rather than reaching into this
 * module.
 */
export const outstandingPurchasesOps = (): Record<string, OpConfig> =>
  pickOps(purchaseOpsCore, [OUTSTANDING_PURCHASES_OP]);
