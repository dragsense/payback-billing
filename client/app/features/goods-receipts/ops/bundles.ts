import { pickOps, type OpConfig } from "~/ops";
import { goodsReceiptOpsCore } from "./core";

/** The op a purchase invoice reads a supplier's uninvoiced receipt lines from. */
export const PENDING_RECEIPT_ITEMS_OP = "listPendingGoodsReceiptItems";

/**
 * Received goods waiting to be invoiced, for the purchase invoice form. The
 * purchases page lists this bundle rather than reaching into this module.
 */
export const pendingReceiptItemsOps = (): Record<string, OpConfig> =>
  pickOps(goodsReceiptOpsCore, [PENDING_RECEIPT_ITEMS_OP]);
