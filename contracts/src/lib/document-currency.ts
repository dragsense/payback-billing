import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../features/subscription/enum";
import { field } from "./field-meta";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/**
 * The currency stock is valued in and tax is filed in. A document in any
 * other currency carries its rate to this one — as a billing does.
 */
export const BASE_CURRENCY = ESubscriptionBillingCurrency.PKR;

/**
 * A purchasing document's currency. The form starts it at the currency chosen
 * in Settings; whoever fills the form in may change it.
 */
export const documentCurrencyField = (order: number) =>
  field(z.nativeEnum(ESubscriptionBillingCurrency).optional(), {
    type: "select",
    label: "Currency",
    order,
    options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
      label: value,
      value,
    })),
  });

/**
 * Exchange rate on the document's date, its currency → `BASE_CURRENCY`. A
 * document already in the base currency leaves it empty.
 */
export const conversionRateField = (order: number) =>
  field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().positive().nullable().optional(),
    ),
    { type: "number", label: "Conversion rate (to PKR)", order },
  );

/**
 * What one unit of `currency` is worth in the base currency: `1` for the base
 * currency itself, otherwise the document's rate — `null` when it has none.
 */
export function baseCurrencyRate(
  currency: string | null | undefined,
  conversionRate: number | null | undefined,
): number | null {
  if (!currency || currency === BASE_CURRENCY) return 1;
  return conversionRate != null && conversionRate > 0 ? conversionRate : null;
}
