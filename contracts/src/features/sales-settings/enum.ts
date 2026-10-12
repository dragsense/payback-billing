/** What happens when a sale would take a client past their credit limit. */
export enum ECreditLimitPolicy {
  /** Let the sale through and say so. */
  WARN = "warn",
  /** Refuse the sale. */
  BLOCK = "block",
}
