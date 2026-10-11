import { describe, expect, it } from "vitest";
import {
  allocatePayment,
  autoAllocate,
  settlementValue,
} from "../lib/payment-allocation";

const invoice = (purchaseId: string, outstanding: number, amount: number) => ({
  purchaseId,
  documentNo: `PI-${purchaseId}`,
  outstanding,
  amount,
});

describe("payment allocation", () => {
  it("settles the amount paid plus the tax withheld", () => {
    expect(settlementValue(9500, 500).toNumber()).toBe(10000);
    expect(settlementValue("0.1", "0.2").toString()).toBe("0.3");
  });

  it("pays one invoice in full with nothing left over", () => {
    const result = allocatePayment(1000, [invoice("1", 1000, 1000)]);
    expect(result.allocated.toNumber()).toBe(1000);
    expect(result.unallocated.toNumber()).toBe(0);
  });

  it("part-pays an invoice", () => {
    const result = allocatePayment(400, [invoice("1", 1000, 400)]);
    expect(result.allocated.toNumber()).toBe(400);
    expect(result.unallocated.toNumber()).toBe(0);
  });

  it("spreads one payment over several invoices", () => {
    const result = allocatePayment(1500, [
      invoice("1", 1000, 1000),
      invoice("2", 800, 500),
    ]);
    expect(result.allocated.toNumber()).toBe(1500);
    expect(result.unallocated.toNumber()).toBe(0);
  });

  it("keeps what is not allocated as an advance", () => {
    const result = allocatePayment(5000, [invoice("1", 1000, 1000)]);
    expect(result.unallocated.toNumber()).toBe(4000);
  });

  it("treats a payment with no allocations as all advance", () => {
    const result = allocatePayment(2500, []);
    expect(result.allocated.toNumber()).toBe(0);
    expect(result.unallocated.toNumber()).toBe(2500);
  });

  it("refuses to pay an invoice more than is owed on it", () => {
    expect(() => allocatePayment(5000, [invoice("1", 1000, 1200)])).toThrow(
      /PI-1 has only 1000.00 outstanding/,
    );
  });

  it("refuses allocations that add up to more than the payment", () => {
    expect(() =>
      allocatePayment(1000, [invoice("1", 1000, 800), invoice("2", 900, 300)]),
    ).toThrow(/add up to 1100.00, more than the 1000.00/);
  });

  it("refuses the same invoice twice", () => {
    expect(() =>
      allocatePayment(1000, [invoice("1", 1000, 300), invoice("1", 1000, 300)]),
    ).toThrow(/listed twice/);
  });

  it("refuses a zero allocation", () => {
    expect(() => allocatePayment(1000, [invoice("1", 1000, 0)])).toThrow(
      /above zero/,
    );
  });

  it("counts withheld tax towards what can be allocated", () => {
    // 9,500 paid and 500 withheld clears a 10,000 invoice.
    const result = allocatePayment(settlementValue(9500, 500), [
      invoice("1", 10000, 10000),
    ]);
    expect(result.unallocated.toNumber()).toBe(0);
  });
});

describe("automatic allocation", () => {
  const invoices = [
    { purchaseId: "old", outstanding: 1000 },
    { purchaseId: "mid", outstanding: 500 },
    { purchaseId: "new", outstanding: 2000 },
  ];
  const plain = (rows: ReturnType<typeof autoAllocate>) =>
    rows.map((row) => [row.purchaseId, row.amount.toNumber()]);

  it("pays the first invoices in full, then part of the next", () => {
    expect(plain(autoAllocate(1800, invoices))).toEqual([
      ["old", 1000],
      ["mid", 500],
      ["new", 300],
    ]);
  });

  it("stops when the money runs out", () => {
    expect(plain(autoAllocate(700, invoices))).toEqual([["old", 700]]);
  });

  it("leaves the rest unallocated when every invoice is paid", () => {
    const rows = autoAllocate(5000, invoices);
    expect(rows.reduce((sum, row) => sum + row.amount.toNumber(), 0)).toBe(3500);
  });

  it("skips invoices with nothing outstanding", () => {
    expect(
      plain(
        autoAllocate(100, [
          { purchaseId: "paid", outstanding: 0 },
          { purchaseId: "open", outstanding: 300 },
        ]),
      ),
    ).toEqual([["open", 100]]);
  });
});
