import type { ICashBookEntry } from "@payback-billing/contracts";
import { dec, roundMoney, type TDecimalInput } from "../../inventory-movements";

/** A book line as it is read, before it has a running balance. */
export type TCashLine = Omit<ICashBookEntry, "moneyIn" | "moneyOut" | "balance"> & {
  date: Date;
  moneyIn: TDecimalInput;
  moneyOut: TDecimalInput;
};

const money = (value: TDecimalInput) => roundMoney(value).toNumber();

/**
 * An account's book from its lines, oldest first: money in adds to what is in
 * the account, money out takes away. Everything before `from` is folded into
 * the opening balance rather than listed.
 */
export function runCashBook(
  lines: TCashLine[],
  from: Date | null,
  opening: TDecimalInput = 0,
): {
  openingBalance: number;
  entries: ICashBookEntry[];
  totalIn: number;
  totalOut: number;
  closingBalance: number;
} {
  let openingBalance = dec(opening);
  let balance = dec(opening);
  let totalIn = dec(0);
  let totalOut = dec(0);
  const entries: ICashBookEntry[] = [];

  for (const line of lines) {
    balance = balance.plus(line.moneyIn).minus(line.moneyOut);
    if (from && line.date < from) {
      openingBalance = balance;
      continue;
    }
    totalIn = totalIn.plus(line.moneyIn);
    totalOut = totalOut.plus(line.moneyOut);
    entries.push({
      date: line.date,
      type: line.type,
      referenceId: line.referenceId,
      documentNo: line.documentNo,
      party: line.party,
      detail: line.detail,
      moneyIn: money(line.moneyIn),
      moneyOut: money(line.moneyOut),
      balance: money(balance),
    });
  }

  return {
    openingBalance: money(openingBalance),
    entries,
    totalIn: money(totalIn),
    totalOut: money(totalOut),
    closingBalance: money(balance),
  };
}
