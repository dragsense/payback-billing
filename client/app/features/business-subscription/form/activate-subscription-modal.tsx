import { useEffect, useState } from "react";
import {
  createBusinessSubscriptionSchema,
  type IBusinessIntegration,
  type ISubscription,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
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
            disabled={isPending || loading}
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
        <SchemaForm
          id="activate-sub-form"
          schema={createBusinessSubscriptionSchema}
          defaultValues={{
            businessId: row.businessId,
            subscriptionId: "",
            selectedFrequency: FREQUENCY_OPTIONS[0] ?? null,
            timezone: "UTC",
            isActive: true,
            includeIntegrationFee: true,
            businessIntegrationId: null,
          }}
          fieldConfig={{
            subscriptionId: {
              label: t("businesses.activate.plan"),
              placeholder: t("businesses.activate.selectPlan"),
              options: plans.map((plan) => ({
                label:
                  plan.title +
                  (plan.integrationFee != null
                    ? ` · fee ${Number(plan.integrationFee).toFixed(2)} ${plan.billingCurrency}`
                    : ""),
                value: plan.id,
              })),
            },
            selectedFrequency: {
              label: t("businesses.activate.frequency"),
              options: FREQUENCY_OPTIONS.map((value) => ({
                label: t(FREQUENCY_LABEL_KEYS[value]),
                value,
              })),
            },
            timezone: { label: t("businesses.activate.timezone") },
            businessIntegrationId: {
              label: t("businesses.activate.integration"),
              placeholder: t("businesses.activate.noIntegration"),
              options: [
                { label: t("businesses.activate.noIntegration"), value: "" },
                ...integrations.map((integration) => ({
                  label:
                    integration.type +
                    (integration.companyName ? ` — ${integration.companyName}` : ""),
                  value: integration.id,
                })),
              ],
            },
            includeIntegrationFee: { hidden: true },
          }}
          className="grid gap-4"
          onSubmit={async (values) => {
            await submit(values);
            close();
          }}
        >
          {({ fields, form }) => {
            const selected = plans.find(
              (p) => p.id === form.watch("subscriptionId"),
            );
            const includeIntegrationFee = form.watch("includeIntegrationFee");

            return (
              <>
                {fields.subscriptionId}
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  {fields.selectedFrequency}
                  {fields.timezone}
                </div>
                {fields.businessIntegrationId}
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={Boolean(includeIntegrationFee)}
                    disabled={!selected?.integrationFee}
                    onCheckedChange={(checked) =>
                      form.setValue("includeIntegrationFee", checked, {
                        shouldValidate: true,
                      })
                    }
                  />
                  {t("businesses.activate.includeIntegrationFee")}
                  {selected?.integrationFee != null
                    ? ` (${Number(selected.integrationFee).toFixed(2)} ${selected.billingCurrency})`
                    : ` (${t("businesses.activate.noFeeOnPlan")})`}
                </label>
              </>
            );
          }}
        </SchemaForm>
      ) : null}
    </Modal>
  );
}
