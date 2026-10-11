import { describe, expect, it } from "vitest";
import {
  purchaseLineAmounts,
  purchaseMatchWarnings,
  purchaseTotals,
} from "../lib/purchase-totals";

const amounts = (line: Parameters<typeof purchaseLineAmounts>[0]) => {
  const result = purchaseLineAmounts(line);
  return {
    lineSubtotal: result.lineSubtotal.toNumber(),
    taxAmount: result.taxAmount.toNumber(),
    lineTotal: result.lineTotal.toNumber(),
    netUnitCost: result.netUnitCost.toNumber(),
  };
};

describe("purchase line amounts", () => {
  it("charges sales tax on the value", () => {
    expect(amounts({ quantity: 10, unitCost: 100, taxRate: 18 })).toEqual({
      lineSubtotal: 1000,
      taxAmount: 180,
      lineTotal: 1180,
      netUnitCost: 100,
    });
  });

  it("takes the discount off before tax, and off the unit cost", () => {
    expect(
      amounts({ quantity: 10, unitCost: 100, discountPercent: 5, taxRate: 18 }),
    ).toEqual({
      lineSubtotal: 950,
      taxAmount: 171,
      lineTotal: 1121,
      netUnitCost: 95,
    });
  });

  it("works Third Schedule tax out of the printed retail price", () => {
    // 10 × 150 retail = 1500, of which 18/118 is tax.
    expect(
      amounts({ quantity: 10, unitCost: 100, taxRate: 18, retailPrice: 150 }),
    ).toEqual({
      lineSubtotal: 1000,
      taxAmount: 228.81,
      lineTotal: 1228.81,
      netUnitCost: 100,
    });
  });

  it("charges nothing on a zero-rated or exempt line", () => {
    expect(amounts({ quantity: 3, unitCost: 33.33 }).taxAmount).toBe(0);
    expect(amounts({ quantity: 3, unitCost: 33.33, taxRate: 0 }).lineTotal).toBe(
      99.99,
    );
  });

  it("rounds money half-up and keeps the unit cost to six places", () => {
    const line = amounts({ quantity: 3, unitCost: 0.335, taxRate: 17 });
    expect(line.lineSubtotal).toBe(1.01);
    expect(line.taxAmount).toBe(0.17);
    expect(line.netUnitCost).toBe(0.336667);
  });
});

describe("purchase totals", () => {
  const lines = [
    purchaseLineAmounts({ quantity: 10, unitCost: 100, taxRate: 18 }),
    purchaseLineAmounts({ quantity: 5, unitCost: 40 }),
  ];

  it("adds the lines up", () => {
    const totals = purchaseTotals(lines, 0);
    expect(totals.subtotal.toNumber()).toBe(1200);
    expect(totals.salesTaxAmount.toNumber()).toBe(180);
    expect(totals.furtherTaxAmount.toNumber()).toBe(0);
    expect(totals.totalAmount.toNumber()).toBe(1380);
  });

  it("adds further tax on the value excluding tax", () => {
    const totals = purchaseTotals(lines, 4);
    expect(totals.furtherTaxAmount.toNumber()).toBe(48);
    expect(totals.totalAmount.toNumber()).toBe(1428);
  });
});

describe("three-way match", () => {
  const received = {
    productName: "Biscuits",
    receivedUnitCost: 100,
    pendingQty: 10,
    receiptNo: "GRN-00001",
  };

  it("says nothing when the invoice agrees with the receipt", () => {
    expect(
      purchaseMatchWarnings([{ ...received, quantity: 10, unitCost: 100 }]),
    ).toEqual([]);
  });

  it("flags a different rate", () => {
    const [warning] = purchaseMatchWarnings([
      { ...received, quantity: 10, unitCost: 105 },
    ]);
    expect(warning).toMatch(/invoiced at 105 but received at 100 on GRN-00001/);
  });

  it("flags more than was received and is still uninvoiced", () => {
    const [warning] = purchaseMatchWarnings([
      { ...received, quantity: 12, unitCost: 100 },
    ]);
    expect(warning).toMatch(/invoiced 12 but only 10 received/);
  });

  it("lets a partial invoice through without comment", () => {
    expect(
      purchaseMatchWarnings([{ ...received, quantity: 4, unitCost: 100 }]),
    ).toEqual([]);
  });
});
