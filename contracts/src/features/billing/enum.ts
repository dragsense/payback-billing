import {
  EPaymentStatus,
  describePayment,
  paymentStatusOf,
} from "../../lib/payment-status";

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

/**
 * What a billing history line records (`billing_history.action`). `source`
 * says who or what did it (a receipt, FBR, PRA, a user); this is the event.
 */
export enum EBillingHistoryAction {
  CREATED = "CREATED",
  UPDATED = "UPDATED",
  LINE_ITEMS_UPDATED = "LINE_ITEMS_UPDATED",
  NOTES_UPDATED = "NOTES_UPDATED",
  DOCUMENTS_UPDATED = "DOCUMENTS_UPDATED",
  DUPLICATED = "DUPLICATED",
  DELETED = "DELETED",
  RESTORED = "RESTORED",
  EMAIL_SENT = "EMAIL_SENT",
  CANCELLED = "CANCELLED",
  REFUNDED = "REFUNDED",
  FAILED = "FAILED",
  /** Money came in on a receipt (or, before receipts, a manual payment). */
  PAYMENT_RECEIVED = "PAYMENT_RECEIVED",
  /** A cancelled receipt took its payment back. */
  PAYMENT_REVERSED = "PAYMENT_REVERSED",
  CREDIT_APPLIED = "CREDIT_APPLIED",
  CREDIT_REMOVED = "CREDIT_REMOVED",
  /** A credit note's credit paid back to the client. */
  CREDIT_REFUNDED = "CREDIT_REFUNDED",
  /** Filed with a tax authority — `source` names which (FBR, PRA). */
  TAX_SUBMITTED = "TAX_SUBMITTED",
  TAX_FAILED = "TAX_FAILED",
  TAX_SKIPPED = "TAX_SKIPPED",
  /** Checked by the authority without being filed. */
  TAX_VERIFIED = "TAX_VERIFIED",
  TAX_VERIFY_FAILED = "TAX_VERIFY_FAILED",
}

/**
 * How much of a credit note's credit is used — set against invoices or paid
 * back to the client. Only a credit note has one (`billings.creditStatus`).
 */
export enum ECreditNoteStatus {
  OPEN = "OPEN",
  PARTIALLY_USED = "PARTIALLY_USED",
  USED = "USED",
}

/**
 * How much of a sales invoice's goods have come back on credit notes, by
 * quantity (`billings.returnStatus`). Null while nothing has.
 */
export enum EReturnStatus {
  PARTIALLY_RETURNED = "PARTIALLY_RETURNED",
  RETURNED = "RETURNED",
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

/** A credit note's status from its amount and what is used of it. */
export function creditNoteStatusOf(
  amount: number | string | null | undefined,
  used: number | string | null | undefined,
): ECreditNoteStatus {
  const status = paymentStatusOf(amount, used);
  if (status === EPaymentStatus.PAID) return ECreditNoteStatus.USED;
  return status === EPaymentStatus.PARTIAL
    ? ECreditNoteStatus.PARTIALLY_USED
    : ECreditNoteStatus.OPEN;
}

type TBillingMoney = {
  status: EBillingStatus;
  amount: number | string | null | undefined;
  paidAmount: number | string | null | undefined;
  dueDate: string | Date | null | undefined;
  type?: EBillingType | null;
  creditAppliedAmount?: number | string | null;
};

/**
 * What a billing's money says about it. An invoice or debit note is owed by
 * the client. A credit note is owed *to* the client: nothing on it is ever
 * outstanding or overdue — it is used up by being set against an invoice or
 * paid back (`paidAmount`), and "paid" means its credit is all used.
 */
export function describeBillingPayment(
  billing: TBillingMoney,
  now: Date = new Date(),
) {
  const stands = !DEAD_BILLING_STATUS_VALUES.includes(billing.status);
  if (billing.type === EBillingType.CREDIT_NOTE) {
    const used =
      (Number(billing.paidAmount) || 0) +
      (Number(billing.creditAppliedAmount) || 0);
    return {
      ...describePayment({ amount: billing.amount, settled: used, dueDate: null }, now),
      outstandingAmount: 0,
      isOverdue: false,
    };
  }
  return describePayment(
    {
      amount: billing.amount,
      settled: billing.paidAmount,
      dueDate: billing.dueDate,
      stands,
    },
    now,
  );
}

/**
 * The one status a screen shows for a billing: how it stands, then — for one
 * that does — what its money says. Paid, part-paid and overdue are worked out
 * from the amount, what has been settled and the due date; they are never
 * stored on the billing.
 */
export function billingDisplayStatus(
  billing: TBillingMoney,
  now: Date = new Date(),
): EBillingStatus {
  if (
    billing.status === EBillingStatus.CANCELLED ||
    billing.status === EBillingStatus.REFUNDED ||
    billing.status === EBillingStatus.FAILED
  ) {
    return billing.status;
  }
  const payment = describeBillingPayment(billing, now);
  if (payment.paymentStatus === EPaymentStatus.PAID) return EBillingStatus.PAID;
  if (payment.isOverdue) return EBillingStatus.OVERDUE;
  if (payment.paymentStatus === EPaymentStatus.PARTIAL) {
    return EBillingStatus.PARTIALLY_PAID;
  }
  return EBillingStatus.PENDING;
}
