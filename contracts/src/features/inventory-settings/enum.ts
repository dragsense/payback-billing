/** What happens when a sale asks for more than is in stock. */
export enum ENegativeStockPolicy {
  /** Let the sale through and say so. */
  WARN = "warn",
  /** Refuse the sale. */
  BLOCK = "block",
}
