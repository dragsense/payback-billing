import { EInventoryReport } from "@payback-billing/contracts";
import { describe, expect, it } from "vitest";
import { buildReport, column } from "../lib/report-table";

const options = {
  canViewCost: true,
  baseCurrency: "PKR",
  generatedOn: "2026-01-01",
};

const definition = {
  report: EInventoryReport.STOCK_VALUATION,
  title: "Stock valuation",
  columns: [
    column.text("product", "Product"),
    column.quantity("quantity", "Quantity", true),
    column.cost("value", "Value"),
  ],
};

describe("buildReport", () => {
  it("turns numeric text into numbers and adds up the totals", () => {
    const report = buildReport(
      definition,
      [
        { product: "A", quantity: "2.5000", value: "250.10" },
        { product: "B", quantity: "1.2500", value: "99.90" },
      ],
      options,
    );
    expect(report.rows[0]).toEqual({ product: "A", quantity: 2.5, value: 250.1 });
    expect(report.totals).toEqual([{ quantity: 3.75, value: 350 }]);
  });

  it("leaves cost columns out entirely without the cost grant", () => {
    const report = buildReport(
      definition,
      [{ product: "A", quantity: "1", value: "100" }],
      { ...options, canViewCost: false },
    );
    expect(report.columns.map((col) => col.key)).toEqual(["product", "quantity"]);
    expect(report.rows[0]).toEqual({ product: "A", quantity: 1 });
    expect(report.totals).toEqual([{ quantity: 1 }]);
  });

  it("totals each currency on its own, never across them", () => {
    const mixed = {
      ...definition,
      columns: [
        column.text("staff", "Staff"),
        column.text("currency", "Currency"),
        column.moneyIn("paid", "Paid"),
      ],
    };
    const rows = [
      { staff: "Ali", currency: "PKR", paid: "100" },
      { staff: "Sara", currency: "USD", paid: "5" },
      { staff: "Omar", currency: "PKR", paid: "50" },
      { staff: "Zoe", currency: "AED", paid: "20" },
    ];
    expect(buildReport(mixed, rows, options).totals).toEqual([
      { currency: "AED", paid: 20 },
      { currency: "PKR", paid: 150 },
      { currency: "USD", paid: 5 },
    ]);
  });

  it("has one totals row when every row is in the same currency", () => {
    const mixed = {
      ...definition,
      columns: [column.text("currency", "Currency"), column.moneyIn("paid", "Paid")],
    };
    expect(
      buildReport(
        mixed,
        [
          { currency: "PKR", paid: "100" },
          { currency: "PKR", paid: "50" },
        ],
        options,
      ).totals,
    ).toEqual([{ currency: "PKR", paid: 150 }]);
  });

  it("has no totals row when there are no rows", () => {
    expect(buildReport(definition, [], options).totals).toBeNull();
  });

  it("keeps a missing number as null rather than zero", () => {
    const report = buildReport(
      definition,
      [{ product: "A", quantity: null, value: null }],
      options,
    );
    expect(report.rows[0]).toEqual({ product: "A", quantity: null, value: null });
  });
});
