import { useEffect } from "react";
import { ESubscriptionBillingCurrency } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { exchangeRatesService } from "../api";
import { billingKeys } from "../query-keys";

/**
 * The live-rate line under a `conversionRate` field — `currency` → `target`.
 * The live rate is filled into an empty field as a suggestion; a saved or
 * typed rate is never replaced, the live one only shows beneath it. Renders
 * nothing when the two currencies are the same.
 */
export function ConversionRateHint({
  currency,
  target = ESubscriptionBillingCurrency.PKR,
  value,
  onUse,
  disabled = false,
}: {
  currency: string | undefined;
  /** What the rate converts into. PKR unless said otherwise. */
  target?: string;
  /** The field's current value, to tell "empty" from "user's own rate". */
  value: unknown;
  onUse: (rate: number) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const needed = Boolean(currency) && currency !== target;
  const rateQuery = useApiQueryKeyed(
    billingKeys.exchangeRate(currency ?? "", target),
    () => exchangeRatesService.rate(currency ?? "", target),
    { enabled: needed, staleTime: 30 * 60_000, retry: false },
  );
  const suggested = needed ? rateQuery.data?.rate : undefined;
  const empty = value == null || value === "";

  // Fill the live rate only into an empty field — never over the user's value.
  useEffect(() => {
    if (suggested != null && empty) onUse(suggested);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested]);

  if (!needed) return null;

  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {rateQuery.isPending
        ? t("billings.create.conversion.loading", { target })
        : suggested != null
          ? t("billings.create.conversion.suggested", {
              currency: currency ?? "",
              rate: suggested.toFixed(4),
              target,
            })
          : t("billings.create.conversion.unavailable")}
      {suggested != null && Number(value) !== suggested ? (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs"
          disabled={disabled}
          onClick={() => onUse(suggested)}
        >
          {t("billings.create.conversion.use")}
        </Button>
      ) : null}
    </p>
  );
}
