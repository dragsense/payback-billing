/** How a supplier was paid. Matches DB `supplier_payments_method_enum`. */
export enum ESupplierPaymentMethod {
  CASH = "CASH",
  CHEQUE = "CHEQUE",
  BANK_TRANSFER = "BANK_TRANSFER",
  ONLINE = "ONLINE",
}

/**
 * Matches DB `supplier_payments_status_enum`. A draft can be edited or
 * deleted; a posted payment has settled invoices and can only be cancelled.
 */
export enum ESupplierPaymentStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
