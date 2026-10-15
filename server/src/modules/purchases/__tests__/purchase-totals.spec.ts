import { describe, expect, it } from "vitest";
import { dec } from "../../inventory-movements/lib/stock-math";
import {
  purchaseLineAmounts,
  purchaseTotals,
  stockUnitCost,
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

describe("stock cost of a purchased unit", () => {
  // 10 units at 100 = 1,000, with 180 of sales tax.
  const line = { quantity: 10, lineSubtotal: 1000, taxAmount: 180 };

  it("excludes the sales tax when the supplier is registered with an authority", () => {
    expect(
      stockUnitCost(line, {
        hasTaxAuthorityRegistration: true,
        furtherTaxRate: 4,
      }).toNumber(),
    ).toBe(100);
  });

  it("adds sales tax and further tax when the supplier is unregistered", () => {
    // (1,000 + 180 + 4% of 1,000) / 10
    expect(
      stockUnitCost(line, {
        hasTaxAuthorityRegistration: false,
        furtherTaxRate: 4,
      }).toNumber(),
    ).toBe(122);
  });

  it("adds only the sales tax when no further tax is charged", () => {
    expect(
      stockUnitCost(line, { hasTaxAuthorityRegistration: false }).toNumber(),
    ).toBe(118);
  });
});

describe("purchase invoice taxes beyond sales and further tax", () => {
  // Value 1,000 with 170 of sales tax — the figures of the withholding rules' own example.
  const lines = [{ lineSubtotal: dec(1000), taxAmount: dec(170) }];

  it("leaves an invoice with none of them as it was", () => {
    const totals = purchaseTotals(lines, {});
    expect(totals.extraTaxAmount.toNumber()).toBe(0);
    expect(totals.fedAmount.toNumber()).toBe(0);
    expect(totals.salesTaxWithheldAmount.toNumber()).toBe(0);
    expect(totals.totalAmount.toNumber()).toBe(1170);
  });

  it("still takes a bare number as the further tax rate", () => {
    const totals = purchaseTotals(lines, 4);
    expect(totals.furtherTaxAmount.toNumber()).toBe(40);
    expect(totals.totalAmount.toNumber()).toBe(1210);
  });

  it("adds extra tax and FED on the value excluding tax", () => {
    const totals = purchaseTotals(lines, { extraTaxRate: 2, fedRate: 5 });
    expect(totals.extraTaxAmount.toNumber()).toBe(20);
    expect(totals.fedAmount.toNumber()).toBe(50);
    expect(totals.totalAmount.toNumber()).toBe(1240);
  });

  it("takes the sales tax withheld off what the supplier is owed", () => {
    // One-fifth of 170 is kept back: the supplier is paid 1,136.
    const totals = purchaseTotals(lines, { salesTaxWithheldRate: 20 });
    expect(totals.salesTaxWithheldAmount.toNumber()).toBe(34);
    expect(totals.salesTaxAmount.toNumber()).toBe(170);
    expect(totals.totalAmount.toNumber()).toBe(1136);
  });

  it("can keep back the whole of the sales tax", () => {
    const totals = purchaseTotals(lines, { salesTaxWithheldRate: 100 });
    expect(totals.totalAmount.toNumber()).toBe(1000);
  });
});
