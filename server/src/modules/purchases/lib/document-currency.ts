import { BadRequestException } from "@nestjs/common";
import { BASE_CURRENCY, baseCurrencyRate } from "@payback-billing/contracts";
import type Decimal from "decimal.js";
import { dec } from "../../inventory-movements";

export type TDocumentCurrency = {
  currency: string;
  conversionRate: number | null;
};

/**
 * The currency a purchasing document is saved with. Nothing picks one for the
 * user: the form sends what was chosen (it starts at the Settings currency),
 * and only a request that names none falls back to the base currency. A
 * document in the base currency carries no rate.
 */
export function documentCurrency(input: {
  currency?: string | null;
  conversionRate?: number | null;
}): TDocumentCurrency {
  const currency = input.currency ?? BASE_CURRENCY;
  return {
    currency,
    conversionRate:
      currency === BASE_CURRENCY ? null : (input.conversionRate ?? null),
  };
}

/** The same, for an edit: what the request leaves out keeps its saved value. */
export function mergeDocumentCurrency(
  saved: TDocumentCurrency,
  input: { currency?: string | null; conversionRate?: number | null },
): TDocumentCurrency {
  return documentCurrency({
    currency: input.currency ?? saved.currency,
    conversionRate:
      input.conversionRate === undefined
        ? saved.conversionRate
        : input.conversionRate,
  });
}

/**
 * What one unit of the document's currency is worth in the base currency —
 * what its costs are multiplied by before they reach stock or the tax
 * register. Refuses a foreign-currency document that has no rate: stock
 * cannot be valued without one.
 */
export function requireBaseRate(document: TDocumentCurrency): Decimal {
  const rate = baseCurrencyRate(document.currency, document.conversionRate);
  if (rate === null) {
    throw new BadRequestException(
      `This document is in ${document.currency} — give its conversion rate to ${BASE_CURRENCY} first`,
    );
  }
  return dec(rate);
}
