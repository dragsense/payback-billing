import { pickOps, type OpConfig } from "~/ops";
import { purchaseOrderOpsCore } from "./core";

/** The op a goods receipt reads a supplier's undelivered order lines from. */
export const PENDING_ORDER_ITEMS_OP = "listPendingPurchaseOrderItems";

/**
 * Ordered goods still to arrive, for the goods receipt form. The goods
 * receipts page lists this bundle rather than reaching into this module.
 */
export const pendingOrderItemsOps = (): Record<string, OpConfig> =>
  pickOps(purchaseOrderOpsCore, [PENDING_ORDER_ITEMS_OP]);
