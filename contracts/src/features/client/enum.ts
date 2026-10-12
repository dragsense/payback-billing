/**
 * What kind of customer a client is. Stored as text on the client row, so a
 * kind can be added here without a database change.
 */
export enum EClientType {
  /** Another business. */
  B2B = "B2B",
  /** An individual consumer. */
  B2C = "B2C",
  /** A government body or public-sector organisation. */
  GOVERNMENT = "GOVERNMENT",
  /** A charity, trust or other not-for-profit. */
  NON_PROFIT = "NON_PROFIT",
  /** Buys to sell on: a dealer, distributor or reseller. */
  RESELLER = "RESELLER",
  OTHER = "OTHER",
}
