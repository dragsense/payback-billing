import { useEffect, useState } from "react";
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
import { FREQUENCY_LABEL_KEYS, FREQUENCY_OPTIONS } from "~/features/subscription";
import {
  OpsComponent,
  useOp,
  type MutationOpComponentProps,
} from "~/ops";

/** Supplies the business dropdown when the caller has no `businessId`. */
const BUSINESS_LIST_OP = "listBusinesses";

/**
 * Subscription's plans op. Picked into the page store, it brings its own
 * picker UI with it — this module mounts that op component and never fetches
 * plans or imports the cards itself.
 */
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
  const currentPlanId = (payload as ActivatePayload | null)?.subscriptionId;
  /** Handed over by the plans op's picker; only the integration fee is read. */
  const [selectedPlan, setSelectedPlan] = useState<ISubscription | null>(null);

  return (
    <SchemaForm
      id="activate-sub-form"
      schema={activateBusinessSubscriptionSchema}
      defaultValues={{
        businessId,
        subscriptionId: currentPlanId ?? "",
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
            <OpsComponent
              store={store}
              name={PLANS_OP}
              field={{
                name: field.name,
                value: field.value ?? "",
                onChange: field.onChange,
                onSelectRecord: (plan) =>
                  setSelectedPlan((plan as ISubscription | null) ?? null),
                // Marks the plan the business is already on.
                selectedOption: currentPlanId
                  ? { value: currentPlanId, label: "" }
                  : undefined,
              }}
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
                disabled={!selectedPlan?.integrationFee}
                onCheckedChange={(checked) =>
                  form.setValue("includeIntegrationFee", checked, {
                    shouldValidate: true,
                  })
                }
              />
              {t("businessSubscriptions.activate.includeIntegrationFee")}
              {selectedPlan?.integrationFee != null
                ? ` (${Number(selectedPlan.integrationFee).toFixed(2)} ${selectedPlan.billingCurrency})`
                : ` (${t("businessSubscriptions.activate.noFeeOnPlan")})`}
            </label>
          </>
        );
      }}
    </SchemaForm>
  );
}
