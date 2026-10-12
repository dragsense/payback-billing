/**
 * Whether an invoice or bill has been paid is worked out, never kept: from
 * what it is for, what has been settled against it (receipts, payments and
 * credit applied to it) and its due date. Nothing stores or accepts a status
 * for it, so it cannot drift from the money.
 */
export enum EPaymentStatus {
  UNPAID = "UNPAID",
  PARTIAL = "PARTIAL",
  PAID = "PAID",
}

type TAmount = number | string | null | undefined;

const cents = (value: TAmount): number =>
  Math.round((Number(value) || 0) * 100);

/** Nothing settled yet, some of it, or all of it. A document for nothing owes nothing. */
export function paymentStatusOf(amount: TAmount, settled: TAmount): EPaymentStatus {
  const total = cents(amount);
  const paid = cents(settled);
  if (paid >= total) return EPaymentStatus.PAID;
  return paid > 0 ? EPaymentStatus.PARTIAL : EPaymentStatus.UNPAID;
}

/**
 * Overdue: still owing, and the due date is before today. A document that no
 * longer stands (cancelled, refunded) is never overdue.
 */
export function isOverdue(
  input: {
    amount: TAmount;
    settled: TAmount;
    dueDate: string | Date | null | undefined;
    stands?: boolean;
  },
  now: Date = new Date(),
): boolean {
  if (input.stands === false || !input.dueDate) return false;
  if (paymentStatusOf(input.amount, input.settled) === EPaymentStatus.PAID) {
    return false;
  }
  const due = new Date(input.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return due.getTime() < startOfToday.getTime();
}

/** What a document shows about its money: status, what is left, overdue or not. */
export function describePayment(input: {
  amount: TAmount;
  settled: TAmount;
  dueDate: string | Date | null | undefined;
  stands?: boolean;
}, now: Date = new Date()): {
  paymentStatus: EPaymentStatus;
  outstandingAmount: number;
  isOverdue: boolean;
} {
  return {
    paymentStatus: paymentStatusOf(input.amount, input.settled),
    outstandingAmount: Math.max(0, cents(input.amount) - cents(input.settled)) / 100,
    isOverdue: isOverdue(input, now),
  };
}

/** The payment filters a list offers: the three states, and overdue. */
export const PAYMENT_FILTERS = ["UNPAID", "PARTIAL", "PAID", "OVERDUE"] as const;
export type TPaymentFilter = (typeof PAYMENT_FILTERS)[number];
