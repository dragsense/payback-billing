import { Money } from "~/components/layout-ui";
import { CheckIcon } from "lucide-react";
import type { ISubscription } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { FEATURE_OPTIONS, FREQUENCY_LABEL_KEYS } from "../form/options";

/**
 * Selectable plan cards — every detail the plan list shows, as a picker.
 * Data comes from the caller (typically the `listSubscriptionPlans` op), so
 * this stays pure UI.
 */
export function SubscriptionPlanCards({
  plans,
  value,
  onChange,
  currentPlanId,
}: {
  plans: ISubscription[];
  value: string;
  onChange: (planId: string) => void;
  /** Marks the plan the business is already on. */
  currentPlanId?: string;
}) {
  const { t } = useI18n();

  if (plans.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("subscriptions.cards.empty")}
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {plans.map((plan) => {
        const selected = plan.id === value;
        const features = FEATURE_OPTIONS.filter((opt) =>
          plan.features?.includes(opt.value),
        );
        return (
          <button
            key={plan.id}
            type="button"
            onClick={() => onChange(plan.id)}
            aria-pressed={selected}
            className={cn(
              "relative grid gap-3 rounded-lg border p-4 text-left transition-colors",
              "hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              selected && "border-primary bg-primary/5 ring-1 ring-primary",
            )}
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-1 rounded-t-lg"
              style={{ backgroundColor: plan.color ?? "transparent" }}
            />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{plan.title}</p>
                {plan.description ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {plan.description}
                  </p>
                ) : null}
              </div>
              {selected ? (
                <CheckIcon className="size-4 shrink-0 text-primary" />
              ) : plan.id === currentPlanId ? (
                <Badge variant="secondary">{t("subscriptions.cards.current")}</Badge>
              ) : null}
            </div>

            <p className="text-2xl font-semibold tabular-nums">
              <Money value={Number(plan.price)} />{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {plan.billingCurrency}
              </span>
            </p>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <Detail
                label={t("subscriptions.fields.frequency")}
                value={(plan.frequency ?? [])
                  .map((f) => t(FREQUENCY_LABEL_KEYS[f]))
                  .join(", ")}
              />
              <Detail
                label={t("subscriptions.fields.trialDays")}
                value={plan.trialPeriod ?? null}
              />
              <Detail
                label={t("subscriptions.fields.discount")}
                value={plan.discountPercentage ?? null}
              />
              <Detail
                label={t("subscriptions.fields.yearlyDiscount")}
                value={plan.yearlyDiscount ?? null}
              />
              <Detail
                label={t("subscriptions.fields.integrationFee")}
                value={
                  plan.integrationFee != null
                    ? Number(plan.integrationFee).toFixed(2)
                    : null
                }
              />
              <Detail
                label={t("subscriptions.fields.integrationTypes")}
                value={(plan.integrationTypes ?? []).join(", ") || null}
              />
            </dl>

            {features.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {features.map((opt) => (
                  <Badge key={opt.value} variant="outline">
                    {t(opt.labelKey)}
                  </Badge>
                ))}
              </div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | number | null;
}) {
  const { t } = useI18n();
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">
        {value === null || value === "" ? t("common.status.dash") : value}
      </dd>
    </>
  );
}
