import type {
  EIntegrationType,
  IBillingIntegrationOption,
  TTaxFilingRate,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { ConversionRateHint } from "./conversion-rate-input";

/** One rate per authority, as typed — empty until there is one. */
export type TaxFilingRateDrafts = Partial<Record<EIntegrationType, number | null>>;

/**
 * The ticked authorities that file in another currency than the billing —
 * the ones that need a rate.
 */
export function authoritiesNeedingRate(
  options: IBillingIntegrationOption[],
  types: EIntegrationType[],
  billingCurrency: string | undefined,
): IBillingIntegrationOption[] {
  return options.filter(
    (option) =>
      types.includes(option.type) && option.currency !== billingCurrency,
  );
}

/** Drafts → the payload's `taxFilingRates`; null while any is missing. */
export function toTaxFilingRates(
  authorities: IBillingIntegrationOption[],
  drafts: TaxFilingRateDrafts,
): TTaxFilingRate[] | null {
  const rates = authorities.map((option) => ({
    type: option.type,
    conversionRate: Number(drafts[option.type]),
  }));
  return rates.every((rate) => rate.conversionRate > 0) ? rates : null;
}

/**
 * A rate field per authority, `billingCurrency` → its currency. A saved rate
 * stays in the field with today's live rate shown beneath it; an empty one is
 * filled with the live rate.
 */
export function TaxFilingRatesInput({
  authorities,
  billingCurrency,
  value,
  onChange,
  disabled = false,
}: {
  authorities: IBillingIntegrationOption[];
  billingCurrency: string;
  value: TaxFilingRateDrafts;
  onChange: (value: TaxFilingRateDrafts) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const set = (type: EIntegrationType, rate: number | null) =>
    onChange({ ...value, [type]: rate });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {authorities.map((option) => {
        const id = `tax-rate-${option.type}`;
        const rate = value[option.type];
        return (
          <div key={option.type} className="grid gap-1.5">
            <Label htmlFor={id}>
              {t("billings.taxRates.field", {
                type: option.type,
                from: billingCurrency,
                to: option.currency,
              })}
            </Label>
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              required
              disabled={disabled}
              placeholder={t("billings.taxRates.placeholder", {
                from: billingCurrency,
                to: option.currency,
              })}
              value={rate ?? ""}
              onChange={(event) =>
                set(
                  option.type,
                  event.target.value === "" ? null : Number(event.target.value),
                )
              }
            />
            <ConversionRateHint
              currency={billingCurrency}
              target={option.currency}
              value={rate}
              onUse={(live) => set(option.type, live)}
              disabled={disabled}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Asked for before a billing ticked for tax authorities is created: the rate
 * each one files at, saved with the billing.
 */
export function TaxFilingRatesModal({
  open,
  authorities,
  billingCurrency,
  value,
  onChange,
  onConfirm,
  onCancel,
  isPending,
}: {
  open: boolean;
  authorities: IBillingIntegrationOption[];
  billingCurrency: string;
  value: TaxFilingRateDrafts;
  onChange: (value: TaxFilingRateDrafts) => void;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const { t } = useI18n();
  const complete = toTaxFilingRates(authorities, value) !== null;

  return (
    <Modal
      open={open}
      title={t("billings.taxRates.title")}
      description={t("billings.taxRates.description")}
      onClose={onCancel}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!complete || isPending}
            onClick={onConfirm}
          >
            {isPending
              ? t("billings.create.submitting")
              : t("billings.taxRates.confirm")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <TaxFilingRatesInput
          authorities={authorities}
          billingCurrency={billingCurrency}
          value={value}
          onChange={onChange}
          disabled={isPending}
        />
        <p className="rounded-md border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
          {t("billings.taxRates.note")}
        </p>
      </div>
    </Modal>
  );
}
