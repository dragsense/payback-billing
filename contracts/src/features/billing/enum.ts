import { EPaymentStatus, describePayment } from "../../lib/payment-status";

/** Matches DB `billings_status_enum` (Payback). */
export enum EBillingStatus {
  PENDING = "PENDING",
  PAID = "PAID",
  PARTIALLY_PAID = "PARTIALLY_PAID",
  OVERDUE = "OVERDUE",
  CANCELLED = "CANCELLED",
  REFUNDED = "REFUNDED",
  FAILED = "FAILED",
}

/** Matches DB `billings_type_enum` (Payback). */
export enum EBillingType {
  SALE_INVOICE = "Sale Invoice",
  CREDIT_NOTE = "Credit Note",
  DEBIT_NOTE = "Debit Note",
  STWH = "STWH",
}

/**
 * Which tax authority a line item is filed under — a business may register
 * with more than one (FBR, PRA, …). Matches DB
 * `billing_line_items_taxauthority_enum`. Replaces the old single-authority
 * `isFbrTaxable` boolean.
 */
export enum ETaxAuthority {
  FBR = "FBR",
  PRA = "PRA",
  NONE = "NONE",
}

/** Lifecycle of an async billing backup bundle (`billing_backups.status`). */
export enum EBillingBackupStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

/** How a billing was paid (Payback `EPaymentMethod`). */
export enum EPaymentMethod {
  CASH = "CASH",
  CARD = "CARD",
  BANK_TRANSFER = "BANK_TRANSFER",
  CHECK = "CHECK",
  EASYPAISA = "EASYPAISA",
  JAZZCASH = "JAZZCASH",
  SADAPAY = "SADAPAY",
  NAYAPAY = "NAYAPAY",
  UPAISA = "UPAISA",
  PAYMAX = "PAYMAX",
  OTHER = "OTHER",
}

/** The statuses a billing is never paid on: it no longer stands. */
export const DEAD_BILLING_STATUS_VALUES: readonly EBillingStatus[] = [
  EBillingStatus.CANCELLED,
  EBillingStatus.REFUNDED,
];

/**
 * The one status a screen shows for a billing: how it stands, then — for one
 * that does — what its money says. Paid, part-paid and overdue are worked out
 * from the amount, what has been settled and the due date; they are never
 * stored on the billing.
 */
export function billingDisplayStatus(
  billing: {
    status: EBillingStatus;
    amount: number | string | null | undefined;
    paidAmount: number | string | null | undefined;
    dueDate: string | Date | null | undefined;
  },
  now: Date = new Date(),
): EBillingStatus {
  if (
    billing.status === EBillingStatus.CANCELLED ||
    billing.status === EBillingStatus.REFUNDED ||
    billing.status === EBillingStatus.FAILED
  ) {
    return billing.status;
  }
  const payment = describePayment(
    {
      amount: billing.amount,
      settled: billing.paidAmount,
      dueDate: billing.dueDate,
    },
    now,
  );
  if (payment.paymentStatus === EPaymentStatus.PAID) return EBillingStatus.PAID;
  if (payment.isOverdue) return EBillingStatus.OVERDUE;
  if (payment.paymentStatus === EPaymentStatus.PARTIAL) {
    return EBillingStatus.PARTIALLY_PAID;
  }
  return EBillingStatus.PENDING;
}
