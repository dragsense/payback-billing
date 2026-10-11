/**
 * Where one serial-numbered unit is. Matches DB `product_serials_status_enum`.
 * Only a unit that is `IN_STOCK` can be sold.
 */
export enum EProductSerialStatus {
  IN_STOCK = "IN_STOCK",
  SOLD = "SOLD",
  /** Sent back to the supplier. */
  RETURNED = "RETURNED",
  DAMAGED = "DAMAGED",
}
