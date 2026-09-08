import type { ESubscriptionBillingCurrency } from "@payback-billing/contracts";

export type CurrencyFormatPrefs = {
  defaultCurrency?: ESubscriptionBillingCurrency | string;
  currencySymbol?: string;
};

type AmountInput = number | string | null | undefined;

function toNumber(value: AmountInput): number {
  if (value == null) return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Render a money amount per the user's `currency` preference — settings are the source of truth. */
export function formatCurrency(
  value: AmountInput,
  prefs: CurrencyFormatPrefs = {},
  locale = "en-US",
): string {
  const amount = toNumber(value);
  const symbol = prefs.currencySymbol ?? "$";
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}

/** Compact money amount (1.2K / 3.4M) for tight dashboard cards. */
export function formatCurrencyCompact(
  value: AmountInput,
  prefs: CurrencyFormatPrefs = {},
): string {
  const amount = toNumber(value);
  const symbol = prefs.currencySymbol ?? "$";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${symbol}${(amount / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${symbol}${(amount / 1_000).toFixed(1)}K`;
  return `${symbol}${amount.toFixed(0)}`;
}
