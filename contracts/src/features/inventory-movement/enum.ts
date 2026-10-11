/** New for payback-billing. Matches DB `inventory_movements_type_enum`. */
export enum EInventoryMovementType {
  PURCHASE_IN = "PURCHASE_IN",
  SALE_OUT = "SALE_OUT",
  ADJUSTMENT = "ADJUSTMENT",
  OPENING_STOCK = "OPENING_STOCK",
  /** Goods back from a customer — a credit note, or a cancelled invoice. */
  SALE_RETURN = "SALE_RETURN",
  /** Goods sent back to a supplier. */
  PURCHASE_RETURN = "PURCHASE_RETURN",
  /** Leaving a warehouse for another. */
  TRANSFER_OUT = "TRANSFER_OUT",
  /** Arriving from another warehouse. */
  TRANSFER_IN = "TRANSFER_IN",
  /** Charges added to what stock cost — a change in value, not in quantity. */
  LANDED_COST = "LANDED_COST",
}
