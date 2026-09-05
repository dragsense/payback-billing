import {
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "@payback-billing/contracts";

/** Same modules Payback exposes on the subscription form (no chat). */
export const FEATURE_OPTIONS: {
  value: ESubscriptionFeatures;
  label: string;
}[] = [
  { value: ESubscriptionFeatures.CUSTOMIZATION, label: "Customization" },
  {
    value: ESubscriptionFeatures.CLIENTSUBSCRIPTION,
    label: "Client Subscriptions",
  },
  { value: ESubscriptionFeatures.STAFF, label: "Staff" },
  { value: ESubscriptionFeatures.ROLES, label: "Roles" },
];

export const FREQUENCY_OPTIONS = Object.values(ESubscriptionFrequency);

export const STATUS_OPTIONS = Object.values(ESubscriptionStatus);

export const CURRENCY_OPTIONS = Object.values(ESubscriptionBillingCurrency);

export function toggleInList<T extends string>(
  list: T[],
  value: T,
  checked: boolean,
): T[] {
  if (checked) return list.includes(value) ? list : [...list, value];
  return list.filter((item) => item !== value);
}
