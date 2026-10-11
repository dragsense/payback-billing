import { EPurchaseOrderStatus } from "@payback-billing/contracts";
import { describe, expect, it } from "vitest";
import { orderStatusAfterReceipt } from "../lib/order-status";

describe("purchase order status after goods receipts", () => {
  it("stays approved while nothing has been received", () => {
    expect(
      orderStatusAfterReceipt([
        { quantity: 10, receivedQty: 0 },
        { quantity: 5, receivedQty: 0 },
      ]),
    ).toBe(EPurchaseOrderStatus.APPROVED);
  });

  it("is partially received after a first, partial receipt", () => {
    expect(
      orderStatusAfterReceipt([
        { quantity: 10, receivedQty: 4 },
        { quantity: 5, receivedQty: 0 },
      ]),
    ).toBe(EPurchaseOrderStatus.PARTIALLY_RECEIVED);
  });

  it("is still partial when one line is complete and another is not", () => {
    expect(
      orderStatusAfterReceipt([
        { quantity: 10, receivedQty: 10 },
        { quantity: 5, receivedQty: 2 },
      ]),
    ).toBe(EPurchaseOrderStatus.PARTIALLY_RECEIVED);
  });

  it("is received once a second receipt completes every line", () => {
    // 4 on the first receipt, 6 on the second.
    expect(
      orderStatusAfterReceipt([
        { quantity: 10, receivedQty: 4 + 6 },
        { quantity: 5, receivedQty: 5 },
      ]),
    ).toBe(EPurchaseOrderStatus.RECEIVED);
  });

  it("counts an over-delivery as received", () => {
    expect(orderStatusAfterReceipt([{ quantity: 10, receivedQty: 12 }])).toBe(
      EPurchaseOrderStatus.RECEIVED,
    );
  });

  it("goes back to approved when a receipt is cancelled", () => {
    expect(orderStatusAfterReceipt([{ quantity: 10, receivedQty: 0 }])).toBe(
      EPurchaseOrderStatus.APPROVED,
    );
  });

  it("compares decimal quantities exactly", () => {
    expect(
      orderStatusAfterReceipt([{ quantity: "0.3", receivedQty: 0.1 + 0.2 }]),
    ).toBe(EPurchaseOrderStatus.RECEIVED);
  });
});
