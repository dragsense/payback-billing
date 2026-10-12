import { describe, expect, it } from "vitest";
import { runCashBook, type TCashLine } from "../lib/cash-book";

const line = (
  day: string,
  type: TCashLine["type"],
  moneyIn: number,
  moneyOut: number,
): TCashLine => ({
  date: new Date(`${day}T00:00:00.000Z`),
  type,
  referenceId: "00000000-0000-0000-0000-000000000000",
  documentNo: "DOC",
  party: null,
  detail: null,
  moneyIn,
  moneyOut,
});

describe("cash book", () => {
  it("starts and ends at the opening balance with no lines", () => {
    const book = runCashBook([], null, 5000);
    expect(book.openingBalance).toBe(5000);
    expect(book.closingBalance).toBe(5000);
    expect(book.entries).toEqual([]);
  });

  it("adds receipts and takes away payments", () => {
    const book = runCashBook(
      [
        line("2026-01-05", "receipt", 1000, 0),
        line("2026-01-06", "payment", 0, 300),
      ],
      null,
      500,
    );
    expect(book.entries.map((entry) => entry.balance)).toEqual([1500, 1200]);
    expect(book.totalIn).toBe(1000);
    expect(book.totalOut).toBe(300);
    expect(book.closingBalance).toBe(1200);
  });

  it("can go below zero — an overdrawn account is shown as it is", () => {
    const book = runCashBook([line("2026-01-05", "payment", 0, 800)], null, 500);
    expect(book.closingBalance).toBe(-300);
  });

  it("folds everything before the range into the opening balance", () => {
    const book = runCashBook(
      [
        line("2025-12-20", "receipt", 700, 0),
        line("2026-01-05", "payment", 0, 200),
      ],
      new Date("2026-01-01T00:00:00.000Z"),
      100,
    );
    expect(book.openingBalance).toBe(800);
    expect(book.entries).toHaveLength(1);
    expect(book.totalIn).toBe(0);
    expect(book.totalOut).toBe(200);
    expect(book.closingBalance).toBe(600);
  });
});
