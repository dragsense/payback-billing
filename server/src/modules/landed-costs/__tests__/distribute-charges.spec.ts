import { ELandedCostMethod } from "@payback-billing/contracts";
import { describe, expect, it } from "vitest";
import { distributeCharges, type TChargeLine } from "../lib/distribute-charges";

const line = (
  quantity: number,
  value: number,
  unitWeight: number | null = null,
  productName = "Item",
): TChargeLine => ({ productId: productName, productName, quantity, value, unitWeight });

const sum = (shares: number[]) =>
  Math.round(shares.reduce((total, share) => total + share, 0) * 100) / 100;

describe("distributeCharges", () => {
  it("shares by value", () => {
    expect(
      distributeCharges(1000, [line(10, 3000), line(10, 1000)], ELandedCostMethod.VALUE),
    ).toEqual([750, 250]);
  });

  it("shares by quantity", () => {
    expect(
      distributeCharges(900, [line(20, 1), line(10, 999)], ELandedCostMethod.QUANTITY),
    ).toEqual([600, 300]);
  });

  it("shares by weight — quantity times the unit weight", () => {
    expect(
      distributeCharges(
        500,
        [line(10, 0, 2), line(5, 0, 6)],
        ELandedCostMethod.WEIGHT,
      ),
    ).toEqual([200, 300]);
  });

  it("gives the rounding remainder to the last line, so shares add up exactly", () => {
    const shares = distributeCharges(
      100,
      [line(1, 1), line(1, 1), line(1, 1)],
      ELandedCostMethod.VALUE,
    );
    expect(shares).toEqual([33.33, 33.33, 33.34]);
    expect(sum(shares)).toBe(100);
  });

  it("refuses weight when a product has none", () => {
    expect(() =>
      distributeCharges(
        100,
        [line(1, 1, 2), line(1, 1, null, "Loose tea")],
        ELandedCostMethod.WEIGHT,
      ),
    ).toThrow(/"Loose tea" has no weight/);
  });

  it("refuses when there is nothing to share by", () => {
    expect(() =>
      distributeCharges(100, [line(5, 0)], ELandedCostMethod.VALUE),
    ).toThrow(/nothing to share the charges by/);
    expect(() => distributeCharges(100, [], ELandedCostMethod.VALUE)).toThrow(
      /no received goods/,
    );
  });
});
