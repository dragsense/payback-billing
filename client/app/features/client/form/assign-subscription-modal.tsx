import { useEffect, useState } from "react";
import type {
  IBusinessIntegration,
  IClientSubscriptionPlan,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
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
  const [clientSubscriptionId, setClientSubscriptionId] = useState("");
  const [businessIntegrationId, setBusinessIntegrationId] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [includeSignupFee, setIncludeSignupFee] = useState(true);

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

  const selected = plans.find((p) => p.id === clientSubscriptionId);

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
          <Button
            type="submit"
            form="assign-sub-form"
            disabled={isPending || loading || !clientSubscriptionId}
          >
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
        <form
          id="assign-sub-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit({
              clientId: row.clientId,
              clientSubscriptionId,
              timezone: timezone.trim() || "UTC",
              includeSignupFee,
              businessIntegrationId: businessIntegrationId || null,
            }).then(() => close());
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="assign-plan">{t("clients.assign.plan")}</Label>
            <select
              id="assign-plan"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={clientSubscriptionId}
              onChange={(e) => setClientSubscriptionId(e.target.value)}
              required
            >
              <option value="">{t("clients.assign.selectPlan")}</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title}
                  {plan.price != null ? ` · $${Number(plan.price).toFixed(2)}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="assign-integration">
              {t("clients.assign.integration")}
            </Label>
            <select
              id="assign-integration"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={businessIntegrationId}
              onChange={(e) => setBusinessIntegrationId(e.target.value)}
            >
              <option value="">{t("clients.assign.noIntegration")}</option>
              {integrations.map((integration) => (
                <option key={integration.id} value={integration.id}>
                  {integration.type}
                  {integration.companyName ? ` — ${integration.companyName}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="assign-tz">{t("clients.assign.timezone")}</Label>
            <Input
              id="assign-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeSignupFee}
              onChange={(e) => setIncludeSignupFee(e.target.checked)}
              disabled={!selected?.signupFee}
            />
            {t("clients.assign.includeSignupFee")}
            {selected?.signupFee != null
              ? ` ($${Number(selected.signupFee).toFixed(2)})`
              : ` (${t("clients.assign.noFeeOnPlan")})`}
          </label>
        </form>
      ) : null}
    </Modal>
  );
}
