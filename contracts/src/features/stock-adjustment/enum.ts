/** Why stock is being corrected. Matches DB `stock_adjustments_reason_enum`. */
export enum EStockAdjustmentReason {
  DAMAGE = "DAMAGE",
  EXPIRY = "EXPIRY",
  THEFT = "THEFT",
  /** A stock count found more or less than the system had. */
  COUNT_DIFFERENCE = "COUNT_DIFFERENCE",
  OTHER = "OTHER",
}

/**
 * Matches DB `stock_adjustments_status_enum`. Where the business uses
 * approvals, a draft is submitted and waits for one before it is posted;
 * otherwise it is posted straight from draft.
 */
export enum EStockAdjustmentStatus {
  DRAFT = "DRAFT",
  PENDING_APPROVAL = "PENDING_APPROVAL",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
