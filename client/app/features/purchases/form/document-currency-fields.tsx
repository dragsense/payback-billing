import type { ReactNode } from "react";
import {
  BASE_CURRENCY,
  type ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
// Deep path, not the barrel — the barrel pulls in billings' ops, which import
// the client-receipt ops that reach this file (an import cycle).
import { ConversionRateHint } from "~/features/billings/form/conversion-rate-input";
import { useCurrencyFormat } from "~/features/settings";

/**
 * What a purchasing form starts its currency fields at: the saved document's
 * own, or — for a new one — the currency chosen in Settings. Nothing fixes it
 * after that; it is an ordinary field the user may change.
 */
export function useDocumentCurrencyDefaults(
  row: { currency: string; conversionRate: number | null } | null,
) {
  const { currency: settingsCurrency } = useCurrencyFormat();
  return {
    currency: (row?.currency ?? settingsCurrency) as ESubscriptionBillingCurrency,
    conversionRate: row?.conversionRate ?? null,
  };
}

/** The rate as it is sent: a document in the base currency carries none. */
export const conversionRateFor = (
  currency: string | null | undefined,
  conversionRate: number | null | undefined,
): number | null =>
  !currency || currency === BASE_CURRENCY ? null : (conversionRate ?? null);

/**
 * A purchasing form's currency and, beside it, its rate to the base currency —
 * the same pair a billing has. The rate only shows for a document outside the
 * base currency, with the live rate offered under it.
 */
export function DocumentCurrencyFields({
  currencyField,
  rateField,
  currency,
  rate,
  onRate,
  disabled = false,
}: {
  /** The form's own `currency` and `conversionRate` fields. */
  currencyField: ReactNode;
  rateField: ReactNode;
  /** What those two fields hold right now. */
  currency: string | undefined;
  rate: unknown;
  /** Puts a rate into the `conversionRate` field. */
  onRate: (rate: number) => void;
  disabled?: boolean;
}) {
  return (
    <>
      {currencyField}
      {currency && currency !== BASE_CURRENCY ? (
        <div>
          {rateField}
          <ConversionRateHint
            currency={currency}
            value={rate}
            onUse={onRate}
            disabled={disabled}
          />
        </div>
      ) : null}
    </>
  );
}
