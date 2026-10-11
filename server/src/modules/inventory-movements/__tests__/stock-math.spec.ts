import { describe, expect, it } from "vitest";
import {
  toBaseQuantity,
  toBaseUnitCost,
  unitFactor,
} from "../../products/lib/unit-conversion";
import {
  averageCostAfterReversal,
  averageCostAfterStockIn,
  roundMoney,
  roundQty,
  stockValue,
} from "../lib/stock-math";

describe("weighted average cost", () => {
  it("takes the incoming cost when nothing is on hand", () => {
    expect(averageCostAfterStockIn(0, 0, 10, 100).toNumber()).toBe(100);
  });

  it("averages old and new stock by quantity", () => {
    // 10 @ 100 + 30 @ 120 = 4600 over 40
    expect(averageCostAfterStockIn(10, 100, 30, 120).toNumber()).toBe(115);
  });

  it("keeps six decimals, rounded half-up", () => {
    // 3 @ 10 + 4 @ 11 = 74 over 7 = 10.571428571…
    expect(averageCostAfterStockIn(3, 10, 4, 11).toString()).toBe("10.571429");
  });

  it("is not thrown off by a negative balance", () => {
    expect(averageCostAfterStockIn(-5, 90, 10, 100).toNumber()).toBe(100);
  });

  it("does not move when nothing comes in", () => {
    expect(averageCostAfterStockIn(10, 100, 0, 500).toNumber()).toBe(100);
  });

  it("returns to the earlier average when a stock-in is reversed", () => {
    const after = averageCostAfterStockIn(10, 100, 30, 120);
    expect(averageCostAfterReversal(40, after, 30, 120).toNumber()).toBe(100);
  });

  it("keeps the average when a reversal empties the stock", () => {
    expect(averageCostAfterReversal(10, 100, 10, 100).toNumber()).toBe(100);
  });
});

describe("rounding", () => {
  it("rounds money half-up to two places", () => {
    expect(roundMoney("1.005").toString()).toBe("1.01");
    expect(roundMoney("2.675").toString()).toBe("2.68");
  });

  it("keeps quantities to four places", () => {
    expect(roundQty("1.23455").toString()).toBe("1.2346");
  });

  it("values stock without float drift", () => {
    expect(stockValue("0.1", "0.2").toString()).toBe("0.02");
    expect(stockValue(3, "33.333333").toString()).toBe("100");
  });
});

describe("unit conversion", () => {
  const product = {
    name: "Biscuits",
    unit: "pcs",
    units: [{ unit: "Carton", factor: 24 }],
  };

  it("treats no unit and the base unit as one", () => {
    expect(unitFactor(product, null).toNumber()).toBe(1);
    expect(unitFactor(product, "PCS").toNumber()).toBe(1);
  });

  it("finds a declared conversion whatever its case", () => {
    expect(unitFactor(product, "carton").toNumber()).toBe(24);
  });

  it("rejects a unit the product does not have", () => {
    expect(() => unitFactor(product, "dozen")).toThrow(/no conversion/);
  });

  it("turns cartons into pieces and a carton price into a piece cost", () => {
    expect(toBaseQuantity(2.5, 24).toNumber()).toBe(60);
    expect(toBaseUnitCost(1000, 24).toString()).toBe("41.666667");
  });
});
