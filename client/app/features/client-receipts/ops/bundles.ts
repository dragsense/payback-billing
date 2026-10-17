import { pickOps, type OpConfig } from "~/ops";
import { outstandingBillingsOps } from "~/features/sales-documents/ops/bundles";
import { filesOpsCore } from "~/features/files/ops/core";
import { clientReceiptOpsCore } from "./core";

/**
 * What the "advance available" notice needs wherever it is mounted: the
 * client's open advances, and the allocate modal with the invoice picker it
 * sets them against.
 */
export const clientAdvanceOps = (): Record<string, OpConfig> => ({
  ...pickOps(clientReceiptOpsCore, [
    "listClientAdvances",
    "allocateClientReceipt",
  ]),
  ...outstandingBillingsOps(),
  // Proof attached while allocating.
  ...pickOps(filesOpsCore, ["uploadFile"]),
});
