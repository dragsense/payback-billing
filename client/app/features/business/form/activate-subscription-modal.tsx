import { useEffect, useState } from "react";
import {
  ESubscriptionFrequency,
  type IBusinessIntegration,
  type ISubscription,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { businessIntegrationsService } from "~/features/business-integration";
import { FREQUENCY_LABEL_KEYS, FREQUENCY_OPTIONS } from "~/features/subscription/form/options";
import { subscriptionsService } from "~/features/subscription/api";
import type { MutationOpComponentProps } from "~/ops";

type ActivatePayload = {
  businessId: string;
};

export function ActivateSubscriptionModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as ActivatePayload;
  const [plans, setPlans] = useState<ISubscription[]>([]);
  const [integrations, setIntegrations] = useState<IBusinessIntegration[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subscriptionId, setSubscriptionId] = useState("");
  const [businessIntegrationId, setBusinessIntegrationId] = useState("");
  const [selectedFrequency, setSelectedFrequency] = useState<
    ESubscriptionFrequency | ""
  >(ESubscriptionFrequency.MONTHLY);
  const [timezone, setTimezone] = useState("UTC");
  const [includeIntegrationFee, setIncludeIntegrationFee] = useState(true);

  useEffect(() => {
    if (!isOpen || !row.businessId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void Promise.all([
      subscriptionsService.list({ page: 1, limit: 100 }),
      businessIntegrationsService.list({
        page: 1,
        limit: 10,
        businessId: row.businessId,
      }),
    ])
      .then(([plansPage, integrationsPage]) => {
        if (cancelled) return;
        setPlans(plansPage.data ?? []);
        setIntegrations(integrationsPage.data ?? []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : t("businesses.activate.plansFailed"),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row.businessId]);

  if (!isOpen || !row.businessId) return null;

  const selected = plans.find((p) => p.id === subscriptionId);

  return (
    <Modal
      open={isOpen}
      title={t("businesses.activate.title")}
      description={t("businesses.activate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.activate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="activate-sub-form"
            disabled={isPending || loading || !subscriptionId}
          >
            {isPending
              ? t("businesses.activate.submitting")
              : t("businesses.activate.submit")}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.activate.loadingPlans")}
        </p>
      ) : null}
      {loadError ? (
        <p className="text-sm text-destructive">{loadError}</p>
      ) : null}
      {!loading && !loadError ? (
        <form
          id="activate-sub-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit({
              businessId: row.businessId,
              subscriptionId,
              selectedFrequency: selectedFrequency || null,
              timezone: timezone.trim() || "UTC",
              isActive: true,
              includeIntegrationFee,
              businessIntegrationId: businessIntegrationId || null,
            }).then(() => close());
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="act-plan">{t("businesses.activate.plan")}</Label>
            <select
              id="act-plan"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={subscriptionId}
              onChange={(e) => setSubscriptionId(e.target.value)}
              required
            >
              <option value="">{t("businesses.activate.selectPlan")}</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title}
                  {plan.integrationFee != null
                    ? ` · fee $${Number(plan.integrationFee).toFixed(2)}`
                    : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="act-freq">{t("businesses.activate.frequency")}</Label>
              <select
                id="act-freq"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={selectedFrequency}
                onChange={(e) =>
                  setSelectedFrequency(
                    e.target.value as ESubscriptionFrequency | "",
                  )
                }
              >
                {FREQUENCY_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {t(FREQUENCY_LABEL_KEYS[value])}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="act-tz">{t("businesses.activate.timezone")}</Label>
              <Input
                id="act-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="act-integration">
              {t("businesses.activate.integration")}
            </Label>
            <select
              id="act-integration"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={businessIntegrationId}
              onChange={(e) => setBusinessIntegrationId(e.target.value)}
            >
              <option value="">{t("businesses.activate.noIntegration")}</option>
              {integrations.map((integration) => (
                <option key={integration.id} value={integration.id}>
                  {integration.type}
                  {integration.companyName ? ` — ${integration.companyName}` : ""}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeIntegrationFee}
              onChange={(e) => setIncludeIntegrationFee(e.target.checked)}
              disabled={!selected?.integrationFee}
            />
            {t("businesses.activate.includeIntegrationFee")}
            {selected?.integrationFee != null
              ? ` ($${Number(selected.integrationFee).toFixed(2)})`
              : ` (${t("businesses.activate.noFeeOnPlan")})`}
          </label>
        </form>
      ) : null}
    </Modal>
  );
}
