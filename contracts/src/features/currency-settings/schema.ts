import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../subscription/enum";

/**
 * The currency a business issues billings in, stored under `currency.*`
 * against the business (the platform owner: their user id). Old Payback
 * `CurrencySettingsDto`.
 */
export const currencySettingsSchema = z.object({
  defaultCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  currencySymbol: z.string().max(10).default("$"),
});

/** PUT /settings/currency — any subset; who may write it is checked server-side. */
export const updateCurrencySettingsSchema = z
  .object({
    defaultCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
    currencySymbol: z.string().trim().min(1).max(10),
  })
  .partial()
  .strict();

/** Stored `currency.*` settings as the complete block the app works with. */
export function resolveCurrencySettings(
  stored: Record<string, unknown> | null | undefined,
): z.infer<typeof currencySettingsSchema> {
  const parsed = currencySettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : currencySettingsSchema.parse({});
}
