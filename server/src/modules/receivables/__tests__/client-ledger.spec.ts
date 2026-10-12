import { describe, expect, it } from "vitest";
import {
  agingBuckets,
  agingTotals,
  runLedger,
  type TLedgerLine,
} from "../lib/client-ledger";

const line = (
  day: string,
  type: TLedgerLine["type"],
  debit: number,
  credit: number,
): TLedgerLine => ({
  date: new Date(`${day}T00:00:00.000Z`),
  type,
  referenceId: null,
  documentNo: null,
  detail: null,
  debit,
  credit,
});

describe("client ledger", () => {
  it("is empty and at zero with no lines", () => {
    expect(runLedger([], null)).toEqual({
      openingBalance: 0,
      entries: [],
      totalDebit: 0,
      totalCredit: 0,
      closingBalance: 0,
    });
  });

  it("adds what the client owes and takes away what settles it", () => {
    const ledger = runLedger(
      [
        line("2026-01-05", "invoice", 1000, 0),
        line("2026-01-10", "invoice_payment", 0, 400),
        line("2026-01-12", "credit_note", 0, 100),
      ],
      null,
    );
    expect(ledger.entries.map((entry) => entry.balance)).toEqual([
      1000, 600, 500,
    ]);
    expect(ledger.totalDebit).toBe(1000);
    expect(ledger.totalCredit).toBe(500);
    expect(ledger.closingBalance).toBe(500);
  });

  it("counts a refund of a credit note as owed again", () => {
    const ledger = runLedger(
      [
        line("2026-01-05", "credit_note", 0, 300),
        line("2026-01-06", "refund", 300, 0),
      ],
      null,
    );
    expect(ledger.entries.map((entry) => entry.balance)).toEqual([-300, 0]);
    expect(ledger.closingBalance).toBe(0);
  });

  it("folds everything before the range into the opening balance", () => {
    const ledger = runLedger(
      [
        line("2025-12-20", "invoice", 700, 0),
        line("2025-12-28", "invoice_payment", 0, 200),
        line("2026-01-05", "invoice", 1000, 0),
      ],
      new Date("2026-01-01T00:00:00.000Z"),
    );
    expect(ledger.openingBalance).toBe(500);
    expect(ledger.entries).toHaveLength(1);
    expect(ledger.entries[0]?.balance).toBe(1500);
    // The totals are the range's own, not the history's.
    expect(ledger.totalDebit).toBe(1000);
    expect(ledger.totalCredit).toBe(0);
    expect(ledger.closingBalance).toBe(1500);
  });

  it("starts from a balance carried in", () => {
    const ledger = runLedger([line("2026-01-05", "invoice", 250, 0)], null, 750);
    expect(ledger.openingBalance).toBe(750);
    expect(ledger.closingBalance).toBe(1000);
  });

  it("does not drift on amounts floating point gets wrong", () => {
    const ledger = runLedger(
      [
        line("2026-01-01", "invoice", 0.1, 0),
        line("2026-01-02", "invoice", 0.2, 0),
        line("2026-01-03", "invoice_payment", 0, 0.3),
      ],
      null,
    );
    expect(ledger.closingBalance).toBe(0);
  });
});

describe("receivables aging", () => {
  const amounts = {
    notDue: 100,
    days0To30: 200,
    days31To60: 0,
    days61To90: 50,
    daysOver90: 0,
    advances: 80,
  };

  it("sums the buckets and sets the client's credit against them", () => {
    const row = agingBuckets("PKR", amounts);
    expect(row.outstanding).toBe(350);
    expect(row.net).toBe(270);
  });

  it("lets a credit larger than what is owed take the net below zero", () => {
    const row = agingBuckets("PKR", { ...amounts, advances: 500 });
    expect(row.net).toBe(-150);
  });

  it("totals each currency on its own", () => {
    const totals = agingTotals([
      agingBuckets("USD", amounts),
      agingBuckets("PKR", amounts),
      agingBuckets("PKR", { ...amounts, notDue: 900 }),
    ]);
    expect(totals.map((total) => total.currency)).toEqual(["PKR", "USD"]);
    expect(totals[0]?.outstanding).toBe(1500);
    expect(totals[0]?.advances).toBe(160);
    expect(totals[1]?.outstanding).toBe(350);
  });
});
