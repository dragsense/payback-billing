import {
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

/** Same modules Payback exposes on the subscription form (no chat). */
export const FEATURE_OPTIONS: {
  value: ESubscriptionFeatures;
  labelKey: TranslationKey;
}[] = [
  {
    value: ESubscriptionFeatures.CUSTOMIZATION,
    labelKey: "subscriptions.features.customization",
  },
  {
    value: ESubscriptionFeatures.CLIENTSUBSCRIPTION,
    labelKey: "subscriptions.features.clientSubscriptions",
  },
  { value: ESubscriptionFeatures.STAFF, labelKey: "subscriptions.features.staff" },
  { value: ESubscriptionFeatures.ROLES, labelKey: "subscriptions.features.roles" },
];

export const FREQUENCY_OPTIONS = Object.values(ESubscriptionFrequency);

export const FREQUENCY_LABEL_KEYS: Record<
  ESubscriptionFrequency,
  TranslationKey
> = {
  [ESubscriptionFrequency.FIXED]: "subscriptions.frequency.fixed",
  [ESubscriptionFrequency.MONTHLY]: "subscriptions.frequency.monthly",
  [ESubscriptionFrequency.YEARLY]: "subscriptions.frequency.yearly",
};

export const STATUS_OPTIONS = Object.values(ESubscriptionStatus);

export const STATUS_LABEL_KEYS: Record<ESubscriptionStatus, TranslationKey> = {
  [ESubscriptionStatus.ACTIVE]: "subscriptions.status.active",
  [ESubscriptionStatus.INACTIVE]: "subscriptions.status.inactive",
  [ESubscriptionStatus.EXPIRED]: "subscriptions.status.expired",
};

export const CURRENCY_OPTIONS = Object.values(ESubscriptionBillingCurrency);

export const CURRENCY_LABEL_KEYS: Record<
  ESubscriptionBillingCurrency,
  TranslationKey
> = {
  [ESubscriptionBillingCurrency.USD]: "subscriptions.currency.usd",
  [ESubscriptionBillingCurrency.AED]: "subscriptions.currency.aed",
  [ESubscriptionBillingCurrency.PKR]: "subscriptions.currency.pkr",
};

export function toggleInList<T extends string>(
  list: T[],
  value: T,
  checked: boolean,
): T[] {
  if (checked) return list.includes(value) ? list : [...list, value];
  return list.filter((item) => item !== value);
}
