import { useEffect, useState } from "react";
import {
  ESubscriptionFrequency,
  type ISubscription,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { FREQUENCY_OPTIONS } from "~/features/subscription/form/options";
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
  const row = (payload ?? {}) as ActivatePayload;
  const [plans, setPlans] = useState<ISubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subscriptionId, setSubscriptionId] = useState("");
  const [selectedFrequency, setSelectedFrequency] = useState<
    ESubscriptionFrequency | ""
  >(ESubscriptionFrequency.MONTHLY);
  const [timezone, setTimezone] = useState("UTC");
  const [includeIntegrationFee, setIncludeIntegrationFee] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void subscriptionsService
      .list({ page: 1, limit: 100 })
      .then((page) => {
        if (cancelled) return;
        setPlans(page.data ?? []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load plans",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen || !row.businessId) return null;

  const selected = plans.find((p) => p.id === subscriptionId);

  return (
    <Modal
      open={isOpen}
      title="Activate subscription"
      description="Choose a plan for this business. Optionally include the plan integration fee."
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : "Activation failed"
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="activate-sub-form"
            disabled={isPending || loading || !subscriptionId}
          >
            {isPending ? "Activating…" : "Activate"}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading plans…</p>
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
            }).then(() => close());
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="act-plan">Plan</Label>
            <select
              id="act-plan"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={subscriptionId}
              onChange={(e) => setSubscriptionId(e.target.value)}
              required
            >
              <option value="">Select plan…</option>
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
              <Label htmlFor="act-freq">Frequency</Label>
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
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="act-tz">Timezone</Label>
              <Input
                id="act-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeIntegrationFee}
              onChange={(e) => setIncludeIntegrationFee(e.target.checked)}
              disabled={!selected?.integrationFee}
            />
            Include integration fee
            {selected?.integrationFee != null
              ? ` ($${Number(selected.integrationFee).toFixed(2)})`
              : " (none on plan)"}
          </label>
        </form>
      ) : null}
    </Modal>
  );
}
