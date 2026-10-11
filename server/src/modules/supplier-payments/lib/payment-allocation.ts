import { BadRequestException } from "@nestjs/common";
import type Decimal from "decimal.js";
import { dec, roundMoney, type TDecimalInput } from "../../inventory-movements";

/**
 * What a payment settles: the money paid plus the income tax withheld from
 * it. The supplier is owed that much less, though only the first left the bank.
 */
export const settlementValue = (
  amount: TDecimalInput,
  withholdingTaxAmount: TDecimalInput,
): Decimal => roundMoney(dec(amount).plus(withholdingTaxAmount));

export type TAllocationCheck = {
  purchaseId: string;
  /** For the error message. */
  documentNo: string;
  amount: TDecimalInput;
  /** What is still owed on the invoice before this allocation. */
  outstanding: TDecimalInput;
};

export type TAllocationResult = {
  allocated: Decimal;
  /** What is left on the payment as an advance. */
  unallocated: Decimal;
};

/**
 * Checks a payment's allocations and splits what it settles into allocated
 * and advance. An invoice may be part-paid, and a payment may leave an
 * advance — but no invoice can be paid more than is owed on it, the same
 * invoice cannot be listed twice, and the allocations cannot add up to more
 * than there is to allocate.
 */
export function allocatePayment(
  available: TDecimalInput,
  allocations: TAllocationCheck[],
): TAllocationResult {
  const seen = new Set<string>();
  let allocated = dec(0);

  for (const allocation of allocations) {
    const amount = roundMoney(allocation.amount);
    if (amount.lte(0)) {
      throw new BadRequestException(
        `The amount against ${allocation.documentNo} must be above zero`,
      );
    }
    if (seen.has(allocation.purchaseId)) {
      throw new BadRequestException(
        `${allocation.documentNo} is listed twice — put its whole amount on one line`,
      );
    }
    seen.add(allocation.purchaseId);

    const outstanding = roundMoney(allocation.outstanding);
    if (amount.gt(outstanding)) {
      throw new BadRequestException(
        `${allocation.documentNo} has only ${outstanding.toFixed(2)} outstanding — ${amount.toFixed(2)} is too much`,
      );
    }
    allocated = allocated.plus(amount);
  }

  const total = roundMoney(available);
  allocated = roundMoney(allocated);
  if (allocated.gt(total)) {
    throw new BadRequestException(
      `The allocations add up to ${allocated.toFixed(2)}, more than the ${total.toFixed(2)} there is to allocate`,
    );
  }
  return { allocated, unallocated: roundMoney(total.minus(allocated)) };
}

/**
 * Spreads an amount over invoices in the order given — oldest first, when the
 * caller sorts them that way — paying each in full before moving to the next.
 */
export function autoAllocate(
  available: TDecimalInput,
  invoices: { purchaseId: string; outstanding: TDecimalInput }[],
): { purchaseId: string; amount: Decimal }[] {
  let remaining = roundMoney(available);
  const result: { purchaseId: string; amount: Decimal }[] = [];
  for (const invoice of invoices) {
    if (remaining.lte(0)) break;
    const outstanding = roundMoney(invoice.outstanding);
    if (outstanding.lte(0)) continue;
    const amount = remaining.lt(outstanding) ? remaining : outstanding;
    result.push({ purchaseId: invoice.purchaseId, amount });
    remaining = roundMoney(remaining.minus(amount));
  }
  return result;
}
