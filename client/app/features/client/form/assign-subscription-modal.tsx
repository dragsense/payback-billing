import { useEffect, useState } from "react";
import {
  createClientSubscriptionSchema,
  type IBusinessIntegration,
  type IClientSubscriptionPlan,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { businessIntegrationsService } from "~/features/business-integration";
import { clientSubscriptionPlansService } from "~/features/client-subscription-plan/api";
import type { MutationOpComponentProps } from "~/ops";

type AssignPayload = {
  clientId: string;
};

export function AssignSubscriptionModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as AssignPayload;
  const [plans, setPlans] = useState<IClientSubscriptionPlan[]>([]);
  const [integrations, setIntegrations] = useState<IBusinessIntegration[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void Promise.all([
      clientSubscriptionPlansService.list({ page: 1, limit: 100, enabled: true }),
      businessIntegrationsService.list({ page: 1, limit: 10 }),
    ])
      .then(([plansPage, integrationsPage]) => {
        if (cancelled) return;
        setPlans(plansPage.data ?? []);
        setIntegrations(integrationsPage.data ?? []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : t("clients.assign.plansFailed"),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen || !row.clientId) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clients.assign.title")}
      description={t("clients.assign.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clients.assign.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="assign-sub-form" disabled={isPending || loading}>
            {isPending ? t("clients.assign.submitting") : t("clients.assign.submit")}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">
          {t("clients.assign.loadingPlans")}
        </p>
      ) : null}
      {loadError ? <p className="text-sm text-destructive">{loadError}</p> : null}
      {!loading && !loadError ? (
        <SchemaForm
          id="assign-sub-form"
          schema={createClientSubscriptionSchema}
          defaultValues={{
            clientId: row.clientId,
            clientSubscriptionId: "",
            timezone: "UTC",
            includeSignupFee: false,
            businessIntegrationId: null,
          }}
          fieldConfig={{
            clientSubscriptionId: {
              label: t("clients.assign.plan"),
              placeholder: t("clients.assign.selectPlan"),
              options: plans.map((plan) => ({
                label:
                  plan.title +
                  (plan.price != null
                    ? ` · ${Number(plan.price).toFixed(2)} ${plan.billingCurrency}`
                    : ""),
                value: plan.id,
              })),
            },
            timezone: { label: t("clients.assign.timezone") },
            businessIntegrationId: {
              label: t("clients.assign.integration"),
              placeholder: t("clients.assign.noIntegration"),
              options: [
                { label: t("clients.assign.noIntegration"), value: "" },
                ...integrations.map((integration) => ({
                  label:
                    integration.type +
                    (integration.companyName ? ` — ${integration.companyName}` : ""),
                  value: integration.id,
                })),
              ],
            },
            includeSignupFee: { hidden: true },
          }}
          className="grid gap-4"
          onSubmit={async (values) => {
            await submit(values);
            close();
          }}
        >
          {({ fields, form }) => {
            const selected = plans.find(
              (p) => p.id === form.watch("clientSubscriptionId"),
            );
            const includeSignupFee = form.watch("includeSignupFee");

            return (
              <>
                {fields.clientSubscriptionId}
                {fields.businessIntegrationId}
                {fields.timezone}
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={Boolean(includeSignupFee)}
                    disabled={!selected?.signupFee}
                    onCheckedChange={(checked) =>
                      form.setValue("includeSignupFee", checked, {
                        shouldValidate: true,
                      })
                    }
                  />
                  {t("clients.assign.includeSignupFee")}
                  {selected?.signupFee != null
                    ? ` (${Number(selected.signupFee).toFixed(2)} ${selected.billingCurrency})`
                    : ` (${t("clients.assign.noFeeOnPlan")})`}
                </label>
              </>
            );
          }}
        </SchemaForm>
      ) : null}
    </Modal>
  );
}
