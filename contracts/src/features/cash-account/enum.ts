/** Where money is kept. Matches DB `cash_accounts.type`. */
export enum ECashAccountType {
  /** A till or a cash box. */
  CASH = "CASH",
  /** An account at a bank, or a mobile wallet. */
  BANK = "BANK",
}
