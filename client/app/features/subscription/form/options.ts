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
    value: ESubscriptionFeatures.CLIENT_SUBSCRIPTIONS,
    labelKey: "subscriptions.features.clientSubscriptions",
  },
  { value: ESubscriptionFeatures.STAFF, labelKey: "subscriptions.features.staff" },
  { value: ESubscriptionFeatures.ROLES, labelKey: "subscriptions.features.roles" },
  {
    value: ESubscriptionFeatures.PRODUCTS,
    labelKey: "subscriptions.features.products",
  },
  {
    value: ESubscriptionFeatures.API_KEYS,
    labelKey: "subscriptions.features.apiKeys",
  },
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
  [ESubscriptionBillingCurrency.EUR]: "subscriptions.currency.eur",
  [ESubscriptionBillingCurrency.GBP]: "subscriptions.currency.gbp",
  [ESubscriptionBillingCurrency.SAR]: "subscriptions.currency.sar",
  [ESubscriptionBillingCurrency.QAR]: "subscriptions.currency.qar",
  [ESubscriptionBillingCurrency.KWD]: "subscriptions.currency.kwd",
  [ESubscriptionBillingCurrency.OMR]: "subscriptions.currency.omr",
  [ESubscriptionBillingCurrency.BHD]: "subscriptions.currency.bhd",
  [ESubscriptionBillingCurrency.CAD]: "subscriptions.currency.cad",
  [ESubscriptionBillingCurrency.AUD]: "subscriptions.currency.aud",
  [ESubscriptionBillingCurrency.CNY]: "subscriptions.currency.cny",
  [ESubscriptionBillingCurrency.INR]: "subscriptions.currency.inr",
  [ESubscriptionBillingCurrency.TRY]: "subscriptions.currency.try",
  [ESubscriptionBillingCurrency.MYR]: "subscriptions.currency.myr",
  [ESubscriptionBillingCurrency.SGD]: "subscriptions.currency.sgd",
};

export function toggleInList<T extends string>(
  list: T[],
  value: T,
  checked: boolean,
): T[] {
  if (checked) return list.includes(value) ? list : [...list, value];
  return list.filter((item) => item !== value);
}
