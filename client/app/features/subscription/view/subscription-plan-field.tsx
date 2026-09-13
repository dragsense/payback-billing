import { useEffect } from "react";
import type {
  IPaginatedResponse,
  ISubscription,
} from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { SubscriptionPlanCards } from "./subscription-plan-cards";

/**
 * The `listSubscriptionPlans` op's own UI — plan cards as a form control.
 *
 * Consumers pick the op (`pickOps(subscriptionOpsCore, ["listSubscriptionPlans"])`)
 * and mount it with `<OpsComponent store={store} name="listSubscriptionPlans"
 * field={…} />`, so plan fetching, loading/error states and card rendering all
 * stay in this module — no cross-feature component import.
 *
 * `field.selectedOption.value` marks the plan the owner is already on;
 * `field.onSelectRecord` hands the owner the chosen plan when it needs more
 * than the id (the integration fee, say).
 */
export function SubscriptionPlanField({
  data,
  isPending,
  isError,
  setParams,
  field,
}: QueryOpComponentProps) {
  const { t } = useI18n();

  useEffect(() => {
    setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isPending) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("subscriptions.loading")}
      </p>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {t("subscriptions.loadFailed")}
      </p>
    );
  }

  if (!field) return null;

  const plans =
    (data as IPaginatedResponse<ISubscription> | undefined)?.data ?? [];

  return (
    <SubscriptionPlanCards
      plans={plans}
      value={typeof field.value === "string" ? field.value : ""}
      onChange={(planId) => {
        field.onChange(planId);
        field.onSelectRecord?.(plans.find((plan) => plan.id === planId) ?? null);
      }}
      currentPlanId={field.selectedOption?.value}
    />
  );
}
