/**
 * Money as text. Amounts are stored and calculated in full; shortening is
 * only ever done here, at display time.
 *
 * An amount names its currency one of two ways, and both are supported:
 * an ISO code (`"PKR"` — billings, plans, dashboards) or a bare symbol
 * (`"Rs"` — the business's own currency setting, used where a figure carries
 * no currency of its own).
 */
export type MoneyUnit = {
  /** ISO 4217 code. Wins over `symbol` when both are given. */
  currency?: string | null;
  /** A symbol to prefix, where there is no ISO code to format with. */
  symbol?: string | null;
};

/** The exact amount: grouped, two decimals at most. */
export function formatMoney(
  amount: number,
  currency: string | null | undefined,
  locale: string,
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency || "USD"}`;
  }
}

/** Compact money (12.9K / 4.2M) for dashboard tiles and chart axes. */
export function formatMoneyCompact(
  amount: number,
  currency: string | null | undefined,
  locale: string,
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount);
  } catch {
    return formatMoney(amount, currency, locale);
  }
}

/** Amounts at or above this are shortened by `compactMoney`. */
export const COMPACT_MONEY_THRESHOLD = 100_000;

function grouped(amount: number, locale: string | undefined, compact: boolean) {
  return new Intl.NumberFormat(
    locale,
    compact
      ? { notation: "compact", maximumFractionDigits: 2 }
      : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  ).format(amount);
}

/**
 * An amount in its short and its exact form — "Rs 1.13M" and
 * "Rs 1,130,000.00". Below the threshold both are the exact form.
 * `isCompact` tells the caller when to offer the exact one (on hover, say).
 */
export function compactMoney(
  amount: number,
  unit: MoneyUnit = {},
  locale = "en-US",
  threshold = COMPACT_MONEY_THRESHOLD,
): { text: string; full: string; isCompact: boolean } {
  const value = Number.isFinite(amount) ? amount : 0;
  const withUnit = (compact: boolean) =>
    unit.currency
      ? compact
        ? formatMoneyCompact(value, unit.currency, locale)
        : formatMoney(value, unit.currency, locale)
      : `${unit.symbol ?? ""}${grouped(value, locale, compact)}`;

  const full = withUnit(false);
  if (Math.abs(value) < threshold) {
    return { text: full, full, isCompact: false };
  }
  return { text: withUnit(true), full, isCompact: true };
}
