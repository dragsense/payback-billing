import { useMemo } from "react";
import { formatCurrency, formatCurrencyCompact } from "~/lib/currency-format";
import { useSettings } from "./use-settings";

/**
 * Money rendering bound to the signed-in user's `currency` preference
 * (defaultCurrency/currencySymbol) — use this instead of raw `toFixed(2)`/`$`
 * anywhere an amount is displayed, so it reflects Settings.
 */
export function useCurrencyFormat() {
  const { currency } = useSettings();

  return useMemo(
    () => ({
      currency: currency.defaultCurrency,
      symbol: currency.currencySymbol,
      formatCurrency: (value: Parameters<typeof formatCurrency>[0]) =>
        formatCurrency(value, currency),
      formatCurrencyCompact: (value: Parameters<typeof formatCurrencyCompact>[0]) =>
        formatCurrencyCompact(value, currency),
    }),
    [currency],
  );
}
