import { EBillingStatus, EBillingType } from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

/** Shared money formatter — list + detail pages. */
export function formatMoney(
  amount: number,
  currency: string | null | undefined,
  locale: string,
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency || "USD"}`;
  }
}

export const BILLING_STATUS_KEYS: Record<EBillingStatus, TranslationKey> = {
  [EBillingStatus.PENDING]: "billings.status.pending",
  [EBillingStatus.PAID]: "billings.status.paid",
  [EBillingStatus.PARTIALLY_PAID]: "billings.status.partiallyPaid",
  [EBillingStatus.OVERDUE]: "billings.status.overdue",
  [EBillingStatus.CANCELLED]: "billings.status.cancelled",
  [EBillingStatus.REFUNDED]: "billings.status.refunded",
  [EBillingStatus.FAILED]: "billings.status.failed",
};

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
