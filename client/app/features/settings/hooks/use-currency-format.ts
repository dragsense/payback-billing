import { useMemo } from "react";
import { formatCurrency, formatCurrencyCompact } from "~/lib/currency-format";
import { useCurrencySettings } from "./use-currency-settings";

/**
 * Money rendering bound to the business's currency settings
 * (defaultCurrency/currencySymbol) — use this instead of raw `toFixed(2)`/`$`
 * anywhere an amount is displayed, so it reflects Settings.
 */
export function useCurrencyFormat() {
  const currency = useCurrencySettings();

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
