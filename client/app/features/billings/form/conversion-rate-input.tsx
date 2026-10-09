import { useEffect } from "react";
import { ESubscriptionBillingCurrency } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { exchangeRatesService } from "../api";
import { billingKeys } from "../query-keys";

/** Tax authorities are filed in PKR, so that is what a billing converts to. */
const TARGET = ESubscriptionBillingCurrency.PKR;

/**
 * The live-rate line under the billing form's `conversionRate` field — the
 * field itself comes from the form schema, as in Payback. The live rate is
 * filled into an empty field as a suggestion; whatever the user types instead
 * is what gets saved. Renders nothing for a PKR billing.
 */
export function ConversionRateHint({
  currency,
  value,
  onUse,
  disabled = false,
}: {
  currency: string | undefined;
  /** The field's current value, to tell "empty" from "user's own rate". */
  value: unknown;
  onUse: (rate: number) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const needed = Boolean(currency) && currency !== TARGET;
  const rateQuery = useApiQueryKeyed(
    billingKeys.exchangeRate(currency ?? "", TARGET),
    () => exchangeRatesService.rate(currency ?? "", TARGET),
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
        ? t("billings.create.conversion.loading")
        : suggested != null
          ? t("billings.create.conversion.suggested", {
              currency: currency ?? "",
              rate: suggested.toFixed(4),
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
