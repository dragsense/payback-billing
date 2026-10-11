import { describe, expect, it } from "vitest";
import { countDifferences } from "../lib/count-differences";

const line = (systemQty: number, countedQty: number | null, productId = "p1") => ({
  productId,
  locationId: null,
  batchId: null,
  systemQty,
  countedQty,
});

describe("countDifferences", () => {
  it("reports stock found and stock missing", () => {
    expect(
      countDifferences([line(10, 12, "found"), line(10, 7, "missing")]),
    ).toEqual([
      { productId: "found", locationId: null, batchId: null, quantityChange: 2 },
      { productId: "missing", locationId: null, batchId: null, quantityChange: -3 },
    ]);
  });

  it("leaves out a line that matches", () => {
    expect(countDifferences([line(5, 5)])).toEqual([]);
  });

  it("leaves out a line nobody counted, rather than treating it as empty", () => {
    expect(countDifferences([line(5, null)])).toEqual([]);
  });

  it("treats a counted zero as everything missing", () => {
    expect(countDifferences([line(5, 0)])[0]?.quantityChange).toBe(-5);
  });

  it("keeps four decimal places without float drift", () => {
    expect(countDifferences([line(0.1, 0.3)])[0]?.quantityChange).toBe(0.2);
  });

  it("keeps the rack and batch the difference is at", () => {
    expect(
      countDifferences([
        { productId: "p", locationId: "rack", batchId: "batch", systemQty: 1, countedQty: 2 },
      ]),
    ).toEqual([
      { productId: "p", locationId: "rack", batchId: "batch", quantityChange: 1 },
    ]);
  });
});
