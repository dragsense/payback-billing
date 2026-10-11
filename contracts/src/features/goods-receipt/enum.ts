/**
 * Matches DB `goods_receipts_status_enum`. A draft can be edited or deleted; a
 * posted one has moved stock and can only be cancelled, which reverses it.
 */
export enum EGoodsReceiptStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}
