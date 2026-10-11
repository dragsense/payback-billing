import { EPurchaseOrderStatus } from "@payback-billing/contracts";
import { dec, type TDecimalInput } from "../../inventory-movements";

/**
 * Where an approved order stands once its receipts are counted: nothing in
 * yet, some of it, or all of it. A line received in excess still counts as
 * complete — the supplier sent more, not less.
 */
export function orderStatusAfterReceipt(
  lines: { quantity: TDecimalInput; receivedQty: TDecimalInput }[],
):
  | EPurchaseOrderStatus.APPROVED
  | EPurchaseOrderStatus.PARTIALLY_RECEIVED
  | EPurchaseOrderStatus.RECEIVED {
  const anyReceived = lines.some((line) => dec(line.receivedQty).gt(0));
  if (!anyReceived) return EPurchaseOrderStatus.APPROVED;
  const allReceived = lines.every((line) =>
    dec(line.receivedQty).gte(line.quantity),
  );
  return allReceived
    ? EPurchaseOrderStatus.RECEIVED
    : EPurchaseOrderStatus.PARTIALLY_RECEIVED;
}
