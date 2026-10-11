import type { ReactNode } from "react";
import { Money } from "~/components/layout-ui";
import { CheckIcon } from "lucide-react";
import type { IClientSubscriptionPlan } from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";

/**
 * Selectable client-plan cards — every detail the plan list shows, as a
 * picker. Data comes from the caller (typically the
 * `listClientSubscriptionPlanOptions` op), so this stays pure UI.
 */
export function ClientSubscriptionPlanCards({
  plans,
  value,
  onChange,
}: {
  plans: IClientSubscriptionPlan[];
  value: string;
  onChange: (planId: string) => void;
}) {
  const { t } = useI18n();

  if (plans.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("clientSubscriptionPlans.cards.empty")}
      </p>
    );
  }

  const money = (amount: number | null | undefined, currency: string) =>
    amount != null ? (
      <Money value={Number(amount)} currency={currency} />
    ) : null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {plans.map((plan) => {
        const selected = plan.id === value;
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
              ) : null}
            </div>

            <p className="text-2xl font-semibold tabular-nums">
              {plan.price != null ? <Money value={Number(plan.price)} /> : "—"}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {plan.billingCurrency}
              </span>
            </p>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <Detail
                label={t("clientSubscriptionPlans.fields.billingFrequency")}
                value={plan.billingFrequency}
              />
              <Detail
                label={t("clientSubscriptionPlans.fields.expiry")}
                value={plan.expiry}
              />
              <Detail
                label={t("clientSubscriptionPlans.fields.signupFee")}
                value={money(plan.signupFee, plan.billingCurrency)}
              />
              <Detail
                label={t("clientSubscriptionPlans.fields.cancellationFee")}
                value={money(plan.cancellationFee, plan.billingCurrency)}
              />
              <Detail
                label={t("clientSubscriptionPlans.fields.discount")}
                value={plan.discountPercentage}
              />
              <Detail
                label={t("clientSubscriptionPlans.fields.trialDays")}
                value={plan.trialPeriod}
              />
            </dl>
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
  value: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">
        {value == null || value === "" ? t("common.status.dash") : value}
      </dd>
    </>
  );
}
