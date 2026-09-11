import { useEffect } from "react";
import {
  activateBusinessSubscriptionSchema,
  type IBusiness,
  type IPaginatedResponse,
  type ISubscription,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import {
  FREQUENCY_LABEL_KEYS,
  FREQUENCY_OPTIONS,
  SubscriptionPlanCards,
} from "~/features/subscription";
import { useOp, type MutationOpComponentProps, type OpsStore } from "~/ops";

/** Supplies the business dropdown when the caller has no `businessId`. */
const BUSINESS_LIST_OP = "listBusinesses";

/** Plans for the cards — subscription's `listSubscriptionPlans`, picked into the store. */
const PLANS_OP = "listSubscriptionPlans";

type ActivatePayload = {
  businessId?: string;
  /** Current plan when switching plans. */
  subscriptionId?: string;
};

type BusinessOption = { label: string; value: string };

/**
 * The one activation path — creates the business's subscription, or switches
 * its plan (payload `subscriptionId` pre-selects the current one).
 *
 * The modal shapes itself from what the caller gives it:
 * - `businessId` on the payload → use it directly, no picker.
 * - no `businessId`, but the page's ops include `listBusinesses` → ask which
 *   business.
 * - neither → say so, rather than submitting without a business.
 */
export function ActivateSubscriptionModal(props: MutationOpComponentProps) {
  const { t } = useI18n();
  const { isOpen, payload, isError, error, close, store } = props;
  const businessId = (payload as ActivatePayload | null)?.businessId ?? "";

  // Plain object lookup, so an absent op is a branch rather than a throw.
  const hasBusinessList = Boolean(store.config.ops[BUSINESS_LIST_OP]);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businessSubscriptions.activate.title")}
      description={t("businessSubscriptions.activate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businessSubscriptions.activate.failed")
          : null
      }
      footer={
        businessId || hasBusinessList ? (
          <>
            <Button type="button" variant="outline" onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="submit"
              form="activate-sub-form"
              disabled={props.isPending}
            >
              {props.isPending
                ? t("businessSubscriptions.activate.submitting")
                : t("businessSubscriptions.activate.submit")}
            </Button>
          </>
        ) : null
      }
    >
      {businessId ? (
        <ActivateForm {...props} businessId={businessId} />
      ) : hasBusinessList ? (
        <ActivateFormWithBusinessPicker {...props} />
      ) : (
        <p className="text-sm text-destructive">
          {t("businessSubscriptions.activate.noBusinessContext")}
        </p>
      )}
    </Modal>
  );
}

/**
 * Mounted only once the parent has confirmed `listBusinesses` exists on the
 * store, so `useOp` — which throws on an unknown op — is safe here. Keeping the
 * lookup in a child is what lets the parent branch without a conditional hook.
 */
function ActivateFormWithBusinessPicker(props: MutationOpComponentProps) {
  const listOp = useOp(props.store, BUSINESS_LIST_OP);

  useEffect(() => {
    if (listOp.kind === "query") listOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page =
    listOp.kind === "query"
      ? (listOp.data as IPaginatedResponse<IBusiness> | undefined)
      : undefined;

  const businessOptions: BusinessOption[] = (page?.data ?? []).map(
    (business) => ({
      label: business.subdomain
        ? `${business.name} (${business.subdomain})`
        : business.name,
      value: business.id,
    }),
  );

  return <ActivateForm {...props} businessId="" businessOptions={businessOptions} />;
}

function ActivateForm({
  store,
  submit,
  payload,
  close,
  businessId,
  businessOptions,
}: MutationOpComponentProps & {
  businessId: string;
  /** Present only when the business is chosen here rather than supplied. */
  businessOptions?: BusinessOption[];
}) {
  const { t } = useI18n();
  // Plans come from subscription's `listSubscriptionPlans`, picked into the
  // page store — this module never calls the subscription API itself.
  const plansOp = useOp(store, PLANS_OP);
  const currentPlanId = (payload as ActivatePayload | null)?.subscriptionId;

  useEffect(() => {
    if (plansOp.kind === "query") plansOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plans =
    plansOp.kind === "query"
      ? ((plansOp.data as IPaginatedResponse<ISubscription> | undefined)?.data ??
        [])
      : [];
  const loading = plansOp.kind === "query" && plansOp.isPending;
  const loadError =
    plansOp.kind === "query" && plansOp.isError
      ? t("businessSubscriptions.activate.plansFailed")
      : null;

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("businessSubscriptions.activate.loadingPlans")}
      </p>
    );
  }

  if (loadError) {
    return <p className="text-sm text-destructive">{loadError}</p>;
  }

  return (
    <SchemaForm
      id="activate-sub-form"
      schema={activateBusinessSubscriptionSchema}
      defaultValues={{
        businessId,
        subscriptionId: (payload as ActivatePayload | null)?.subscriptionId ?? "",
        selectedFrequency: FREQUENCY_OPTIONS[0] ?? null,
        timezone: "UTC",
        includeIntegrationFee: true,
      }}
      fieldConfig={{
        // Hidden when handed a business; a real select when choosing one.
        businessId: businessOptions
          ? {
              type: "select",
              label: t("businessSubscriptions.activate.business"),
              placeholder: t("businessSubscriptions.activate.selectBusiness"),
              options: businessOptions,
            }
          : { type: "hidden" },
        subscriptionId: {
          label: t("businessSubscriptions.activate.plan"),
          render: ({ field }) => (
            <SubscriptionPlanCards
              plans={plans}
              value={field.value ?? ""}
              onChange={field.onChange}
              currentPlanId={currentPlanId}
            />
          ),
        },
        selectedFrequency: {
          label: t("businessSubscriptions.activate.frequency"),
          options: FREQUENCY_OPTIONS.map((value) => ({
            label: t(FREQUENCY_LABEL_KEYS[value]),
            value,
          })),
        },
        timezone: { label: t("businessSubscriptions.activate.timezone") },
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
            {fields.businessId}
            {fields.subscriptionId}
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              {fields.selectedFrequency}
              {fields.timezone}
            </div>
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
              {t("businessSubscriptions.activate.includeIntegrationFee")}
              {selected?.integrationFee != null
                ? ` (${Number(selected.integrationFee).toFixed(2)} ${selected.billingCurrency})`
                : ` (${t("businessSubscriptions.activate.noFeeOnPlan")})`}
            </label>
          </>
        );
      }}
    </SchemaForm>
  );
}
