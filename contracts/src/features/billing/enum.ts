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
