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
