/** Why stock is being corrected. Matches DB `stock_adjustments_reason_enum`. */
export enum EStockAdjustmentReason {
  DAMAGE = "DAMAGE",
  EXPIRY = "EXPIRY",
  THEFT = "THEFT",
  OTHER = "OTHER",
}

/** Matches DB `stock_adjustments_status_enum`. */
export enum EStockAdjustmentStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
