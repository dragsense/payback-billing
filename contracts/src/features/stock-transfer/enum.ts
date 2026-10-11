/**
 * Matches DB `stock_transfers_status_enum`.
 *
 * Dispatching a draft takes the goods out of the source warehouse — they are
 * then in transit, in neither. Receiving puts them into the destination. A
 * transfer may do both at once.
 */
export enum EStockTransferStatus {
  DRAFT = "DRAFT",
  IN_TRANSIT = "IN_TRANSIT",
  RECEIVED = "RECEIVED",
  CANCELLED = "CANCELLED",
}
