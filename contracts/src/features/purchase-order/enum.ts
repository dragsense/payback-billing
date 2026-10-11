/**
 * Matches DB `purchase_orders_status_enum`.
 *
 * A draft becomes an order once approved. Goods receipts against it move it
 * to partially, then fully, received. An order that will get no more is
 * closed by hand; one that got nothing can be cancelled.
 */
export enum EPurchaseOrderStatus {
  DRAFT = "DRAFT",
  APPROVED = "APPROVED",
  PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED",
  RECEIVED = "RECEIVED",
  CLOSED = "CLOSED",
  CANCELLED = "CANCELLED",
}
