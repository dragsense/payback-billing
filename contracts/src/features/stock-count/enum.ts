/**
 * Matches DB `stock_counts_status_enum`. A count is filled in while it is a
 * draft; posting it raises a stock adjustment for the differences.
 */
export enum EStockCountStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
