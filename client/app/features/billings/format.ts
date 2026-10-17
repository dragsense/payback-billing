import {
  EBillingStatus,
  EBillingType,
  ECreditNoteStatus,
  EReturnStatus,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

// Money formatting lives in `~/lib/money` — re-exported for the callers
// that already import it from here.
export { formatMoney, formatMoneyCompact } from "~/lib/money";

export const BILLING_STATUS_KEYS: Record<EBillingStatus, TranslationKey> = {
  [EBillingStatus.PENDING]: "billings.status.pending",
  [EBillingStatus.PAID]: "billings.status.paid",
  [EBillingStatus.PARTIALLY_PAID]: "billings.status.partiallyPaid",
  [EBillingStatus.OVERDUE]: "billings.status.overdue",
  [EBillingStatus.CANCELLED]: "billings.status.cancelled",
  [EBillingStatus.REFUNDED]: "billings.status.refunded",
  [EBillingStatus.FAILED]: "billings.status.failed",
};

export const CREDIT_NOTE_STATUS_KEYS: Record<ECreditNoteStatus, TranslationKey> = {
  [ECreditNoteStatus.OPEN]: "billings.status.creditOpen",
  [ECreditNoteStatus.PARTIALLY_USED]: "billings.status.creditPartlyUsed",
  [ECreditNoteStatus.USED]: "billings.status.creditUsed",
};

export const RETURN_STATUS_KEYS: Record<EReturnStatus, TranslationKey> = {
  [EReturnStatus.PARTIALLY_RETURNED]: "billings.status.partiallyReturned",
  [EReturnStatus.RETURNED]: "billings.status.returned",
};

/**
 * The label for a billing's status. One that still stands shows, before its
 * payment: a credit note its own credit status (open, partly used, used), and
 * an invoice whose goods came back its return status.
 */
export function billingStatusKey(
  status: EBillingStatus,
  billing: {
    creditStatus?: ECreditNoteStatus | null;
    returnStatus?: EReturnStatus | null;
  },
): TranslationKey {
  const stands =
    status !== EBillingStatus.CANCELLED &&
    status !== EBillingStatus.REFUNDED &&
    status !== EBillingStatus.FAILED;
  if (stands && billing.creditStatus) {
    return CREDIT_NOTE_STATUS_KEYS[billing.creditStatus];
  }
  if (stands && billing.returnStatus) {
    return RETURN_STATUS_KEYS[billing.returnStatus];
  }
  return BILLING_STATUS_KEYS[status];
}

/** Badge colors for each billing status — list + detail pages. */
export const BILLING_STATUS_VARIANTS: Record<
  EBillingStatus,
  "default" | "secondary" | "outline" | "success" | "destructive" | "warning"
> = {
  [EBillingStatus.PENDING]: "warning",
  [EBillingStatus.PAID]: "success",
  [EBillingStatus.PARTIALLY_PAID]: "default",
  [EBillingStatus.OVERDUE]: "destructive",
  [EBillingStatus.CANCELLED]: "secondary",
  [EBillingStatus.REFUNDED]: "outline",
  [EBillingStatus.FAILED]: "destructive",
};

/** A due date counts as overdue once it has passed and money is still owed. */
export function isBillingOverdue(
  dueDate: string | Date | null | undefined,
  status: EBillingStatus,
): boolean {
  if (!dueDate || !isBillingPayable(status)) return false;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < Date.now();
}

export const BILLING_TYPE_KEYS: Record<EBillingType, TranslationKey> = {
  [EBillingType.SALE_INVOICE]: "billings.type.saleInvoice",
  [EBillingType.CREDIT_NOTE]: "billings.type.creditNote",
  [EBillingType.DEBIT_NOTE]: "billings.type.debitNote",
  [EBillingType.STWH]: "billings.type.stwh",
};

/** Statuses that can still take a payment — drives the list/detail "Pay" action. */
export const PAYABLE_BILLING_STATUSES: readonly EBillingStatus[] = [
  EBillingStatus.PENDING,
  EBillingStatus.PARTIALLY_PAID,
  EBillingStatus.OVERDUE,
];

export function isBillingPayable(status: EBillingStatus): boolean {
  return PAYABLE_BILLING_STATUSES.includes(status);
}

/** Already-terminal statuses that shouldn't offer "Cancel" again. */
const NON_CANCELLABLE_BILLING_STATUSES: readonly EBillingStatus[] = [
  EBillingStatus.CANCELLED,
  EBillingStatus.REFUNDED,
];

export function isBillingCancellable(status: EBillingStatus): boolean {
  return !NON_CANCELLABLE_BILLING_STATUSES.includes(status);
}

/** Only money already collected can be refunded. */
export function isBillingRefundable(status: EBillingStatus): boolean {
  return (
    status === EBillingStatus.PAID || status === EBillingStatus.PARTIALLY_PAID
  );
}

/** "Mark failed" only makes sense before money has changed hands. */
const FAILABLE_BILLING_STATUSES: readonly EBillingStatus[] = [
  EBillingStatus.PENDING,
  EBillingStatus.OVERDUE,
];

export function isBillingFailable(status: EBillingStatus): boolean {
  return FAILABLE_BILLING_STATUSES.includes(status);
}
