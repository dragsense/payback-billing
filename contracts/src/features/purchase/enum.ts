/**
 * Matches DB `purchases_status_enum`. A draft can be edited or deleted; a
 * posted invoice is a payable (and, as a purchase bill, has moved stock) and
 * can only be cancelled.
 */
export enum EPurchaseStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
