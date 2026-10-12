import type {
  IClientLedgerEntry,
  IReceivablesAgingRow,
} from "@payback-billing/contracts";
import { dec, roundMoney, type TDecimalInput } from "../../inventory-movements";

/** A ledger line as it is read, before it has a running balance. */
export type TLedgerLine = Omit<IClientLedgerEntry, "debit" | "credit" | "balance"> & {
  date: Date;
  debit: TDecimalInput;
  credit: TDecimalInput;
};

export type TLedgerResult = {
  openingBalance: number;
  entries: IClientLedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
};

const money = (value: TDecimalInput) => roundMoney(value).toNumber();

/**
 * A client's ledger from its lines, oldest first. A debit is something the
 * client owes and adds to the balance; a credit settles it and takes away.
 *
 * Everything before `from` is folded into the opening balance rather than
 * listed, so a ledger for one month still starts from what was owed going
 * into it.
 */
export function runLedger(
  lines: TLedgerLine[],
  from: Date | null,
  opening: TDecimalInput = 0,
): TLedgerResult {
  let openingBalance = dec(opening);
  let balance = dec(opening);
  let totalDebit = dec(0);
  let totalCredit = dec(0);
  const entries: IClientLedgerEntry[] = [];

  for (const line of lines) {
    balance = balance.plus(line.debit).minus(line.credit);
    if (from && line.date < from) {
      openingBalance = balance;
      continue;
    }
    totalDebit = totalDebit.plus(line.debit);
    totalCredit = totalCredit.plus(line.credit);
    entries.push({
      date: line.date,
      type: line.type,
      referenceId: line.referenceId,
      documentNo: line.documentNo,
      detail: line.detail,
      debit: money(line.debit),
      credit: money(line.credit),
      balance: money(balance),
    });
  }

  return {
    openingBalance: money(openingBalance),
    entries,
    totalDebit: money(totalDebit),
    totalCredit: money(totalCredit),
    closingBalance: money(balance),
  };
}

export type TAgingBuckets = Omit<IReceivablesAgingRow, "companyId" | "companyName">;

type TAmountKey = Exclude<keyof TAgingBuckets, "currency">;

const AMOUNT_KEYS: TAmountKey[] = [
  "notDue",
  "days0To30",
  "days31To60",
  "days61To90",
  "daysOver90",
  "outstanding",
  "advances",
  "net",
];

/**
 * One client's aging in one currency: the unpaid invoices by age, their sum,
 * and that sum less what the client holds in credit.
 */
export function agingBuckets(
  currency: string,
  amounts: Record<
    "notDue" | "days0To30" | "days31To60" | "days61To90" | "daysOver90" | "advances",
    TDecimalInput
  >,
): TAgingBuckets {
  const outstanding = dec(amounts.notDue)
    .plus(amounts.days0To30)
    .plus(amounts.days31To60)
    .plus(amounts.days61To90)
    .plus(amounts.daysOver90);
  return {
    currency,
    notDue: money(amounts.notDue),
    days0To30: money(amounts.days0To30),
    days31To60: money(amounts.days31To60),
    days61To90: money(amounts.days61To90),
    daysOver90: money(amounts.daysOver90),
    outstanding: money(outstanding),
    advances: money(amounts.advances),
    net: money(outstanding.minus(amounts.advances)),
  };
}

/** One total per currency — amounts in different currencies are never added. */
export function agingTotals(rows: TAgingBuckets[]): TAgingBuckets[] {
  const totals = new Map<string, TAgingBuckets>();
  for (const row of rows) {
    const total =
      totals.get(row.currency) ??
      agingBuckets(row.currency, {
        notDue: 0,
        days0To30: 0,
        days31To60: 0,
        days61To90: 0,
        daysOver90: 0,
        advances: 0,
      });
    for (const key of AMOUNT_KEYS) {
      total[key] = money(dec(total[key]).plus(row[key]));
    }
    totals.set(row.currency, total);
  }
  return [...totals.values()].sort((a, b) =>
    a.currency.localeCompare(b.currency),
  );
}
