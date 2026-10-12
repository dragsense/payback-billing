/**
 * Matches DB `client_receipts_status_enum`. A draft can be edited or deleted;
 * a posted receipt has settled invoices and can only be cancelled.
 */
export enum EClientReceiptStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
