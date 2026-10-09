import { useEffect } from "react";
import { ESubscriptionBillingCurrency } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { exchangeRatesService } from "../api";
import { billingKeys } from "../query-keys";

/** Tax authorities are filed in PKR, so that is what a billing converts to. */
const TARGET = ESubscriptionBillingCurrency.PKR;

/**
 * The billing's conversion rate to PKR, for a billing raised in another
 * currency. The live rate is fetched as a suggestion and filled in while the
 * field is empty; whatever the user types instead is what gets saved.
 * Renders nothing for a PKR billing, which needs no conversion.
 */
export function ConversionRateInput({
  currency,
  value,
  onChange,
  disabled = false,
}: {
  currency: string | undefined;
  /** Held as text so a half-typed number is not reformatted mid-edit. */
  value: string;
  onChange: (value: string) => void;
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

  // Fill the live rate only into an empty field — never over the user's value.
  useEffect(() => {
    if (suggested != null && value.trim() === "") {
      onChange(String(suggested));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested]);

  if (!needed) return null;

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-medium" htmlFor="conversionRate">
        {t("billings.fields.conversionRate")}
      </label>
      <Input
        id="conversionRate"
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("billings.create.conversion.placeholder", {
          currency: currency ?? "",
        })}
      />
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {rateQuery.isPending
          ? t("billings.create.conversion.loading")
          : suggested != null
            ? t("billings.create.conversion.suggested", {
                currency: currency ?? "",
                rate: suggested.toFixed(4),
              })
            : t("billings.create.conversion.unavailable")}
        {suggested != null && value !== String(suggested) ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            disabled={disabled}
            onClick={() => onChange(String(suggested))}
          >
            {t("billings.create.conversion.use")}
          </Button>
        ) : null}
      </p>
    </div>
  );
}
