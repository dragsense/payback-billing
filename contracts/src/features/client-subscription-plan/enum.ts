/** Matches DB `clientSubscriptions_billingfrequency_enum` (Payback). */
export enum EClientSubscriptionBillingFrequency {
  DAILY = "DAILY",
  WEEKLY = "WEEKLY",
  MONTHLY = "MONTHLY",
  QUARTERLY = "QUARTERLY",
  BI_ANNUALLY = "BI_ANNUALLY",
  ANNUALLY = "ANNUALLY",
}

/** Matches DB `clientSubscriptions_expiry_enum` (Payback). */
export enum EClientSubscriptionExpiry {
  AFTER_1_MONTH = "AFTER_1_MONTH",
  AFTER_3_MONTHS = "AFTER_3_MONTHS",
  AFTER_6_MONTHS = "AFTER_6_MONTHS",
  AFTER_1_YEAR = "AFTER_1_YEAR",
  AFTER_2_YEARS = "AFTER_2_YEARS",
  NEVER = "NEVER",
}

/** Payment preference offered on a client subscription plan (Payback). */
export enum EPaymentPreference {
  CASH = "CASH",
  ONLINE = "ONLINE",
}
