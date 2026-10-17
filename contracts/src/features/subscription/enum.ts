import { EResource } from "../permission";

export enum ESubscriptionStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  EXPIRED = "expired",
}

export enum ESubscriptionFrequency {
  FIXED = "fixed",
  MONTHLY = "monthly",
  YEARLY = "yearly",
}

/**
 * Plan modules offered in product UI / contracts.
 * DB enum still contains legacy `chat`; we do not expose or assign it.
 */
export enum ESubscriptionFeatures {
  ROLES = EResource.ROLES,
  CUSTOMIZATION = EResource.CUSTOMIZATION,
  /** Matches DB `subscriptions_features_enum` value 'clientSubscriptions'. */
  CLIENT_SUBSCRIPTIONS = EResource.CLIENT_SUBSCRIPTION_PLANS,
  STAFF = EResource.STAFF,
  /** Products, purchases and stock movements. */
  PRODUCTS = EResource.PRODUCTS,
  /** Business API keys (clients and billings endpoints). */
  API_KEYS = EResource.API_KEYS,
}

/** Matches DB `subscriptions_billingcurrency_enum`. */
export enum ESubscriptionBillingCurrency {
  USD = "USD",
  AED = "AED",
  PKR = "PKR",
  EUR = "EUR",
  GBP = "GBP",
  SAR = "SAR",
  QAR = "QAR",
  KWD = "KWD",
  OMR = "OMR",
  BHD = "BHD",
  CAD = "CAD",
  AUD = "AUD",
  CNY = "CNY",
  INR = "INR",
  TRY = "TRY",
  MYR = "MYR",
  SGD = "SGD",
}

/** State of a plan assigned to a business or client (replaces `isActive`). */
export enum ESubscriptionAssignmentStatus {
  ACTIVE = "ACTIVE",
  CANCELLED = "CANCELLED",
  SUSPENDED = "SUSPENDED",
}
