/**
 * Matches DB `opening_stocks_status_enum`. A draft can be edited or deleted; a
 * posted one has moved stock and can only be cancelled, which reverses it.
 */
export enum EOpeningStockStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
