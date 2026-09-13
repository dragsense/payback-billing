import { useEffect } from "react";
import type {
  IClientSubscriptionPlan,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { ClientSubscriptionPlanCards } from "./client-subscription-plan-cards";

/**
 * The `listClientSubscriptionPlanOptions` op's own UI — plan cards as a form
 * control.
 *
 * Consumers pick the op and mount it with `<OpsComponent store={store}
 * name="listClientSubscriptionPlanOptions" field={…} />`, so plan fetching,
 * loading/error states and card rendering all stay in this module — no
 * cross-feature component import.
 *
 * `field.onSelectRecord` hands the owner the chosen plan when it needs more
 * than the id (the signup fee, say).
 */
export function ClientSubscriptionPlanField({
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
        {t("clientSubscriptionPlans.loading")}
      </p>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {t("clientSubscriptionPlans.loadFailed")}
      </p>
    );
  }

  if (!field) return null;

  const plans =
    (data as IPaginatedResponse<IClientSubscriptionPlan> | undefined)?.data ??
    [];

  return (
    <ClientSubscriptionPlanCards
      plans={plans}
      value={typeof field.value === "string" ? field.value : ""}
      onChange={(planId) => {
        field.onChange(planId);
        field.onSelectRecord?.(plans.find((plan) => plan.id === planId) ?? null);
      }}
    />
  );
}
