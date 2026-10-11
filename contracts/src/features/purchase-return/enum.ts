/**
 * Matches DB `purchase_returns_status_enum`. A draft can be edited or
 * deleted; a posted return has sent stock back and reduced what is owed, and
 * can only be cancelled.
 */
export enum EPurchaseReturnStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
