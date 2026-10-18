import { useEffect, useState } from "react";
import {
  activateBusinessSubscriptionSchema,
  ESubscriptionAssignmentStatus,
  type IBusiness,
  type IBusinessSubscription,
  type IPaginatedResponse,
  type ISubscription,
  type TActivateBusinessSubscriptionData,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useDateFormat } from "~/features/settings";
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
  const businessId = (payload as TActivateBusinessSubscriptionData | null)?.businessId ?? "";

  // Plain object lookup, so an absent op is a branch rather than a throw.
  const hasBusinessList = Boolean(store.config.ops[BUSINESS_LIST_OP]);
  /** Set by the form when the choice matches the plan already active. */
  const [blocked, setBlocked] = useState(false);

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
              disabled={props.isPending || blocked}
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
        <ActivateForm {...props} businessId={businessId} onBlockedChange={setBlocked} />
      ) : hasBusinessList ? (
        <ActivateFormWithBusinessPicker {...props} onBlockedChange={setBlocked} />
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
function ActivateFormWithBusinessPicker(
  props: MutationOpComponentProps & { onBlockedChange: (blocked: boolean) => void },
) {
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
      label: business.domain
        ? `${business.name} (${business.domain})`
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
  onBlockedChange,
}: MutationOpComponentProps & {
  businessId: string;
  /** Present only when the business is chosen here rather than supplied. */
  businessOptions?: BusinessOption[];
  onBlockedChange: (blocked: boolean) => void;
}) {
  const { t } = useI18n();
  const opened = payload as
    | (TActivateBusinessSubscriptionData & { current?: IBusinessSubscription })
    | null;
  const currentPlanId = opened?.subscriptionId;
  const current = opened?.current;
  /** Handed over by the plans op's picker; only the integration fee is read. */
  const [selectedPlan, setSelectedPlan] = useState<ISubscription | null>(null);

  return (
    <SchemaForm
      id="activate-sub-form"
      schema={activateBusinessSubscriptionSchema}
      defaultValues={{
        businessId,
        subscriptionId: currentPlanId ?? "",
        selectedFrequency:
          opened?.selectedFrequency ?? FREQUENCY_OPTIONS[0] ?? null,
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
            {/* Timezone comes from the browser via the X-Timezone header. */}
            {fields.selectedFrequency}
            {current ? (
              <PlanChangeNotice
                current={current}
                subscriptionId={form.watch("subscriptionId")}
                selectedFrequency={form.watch("selectedFrequency") ?? null}
                onBlockedChange={onBlockedChange}
              />
            ) : null}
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

/**
 * What activating does to the business's existing subscription: the same
 * active plan is refused (a no-op would bill twice; a frequency-only change
 * is done by cancelling and reactivating), and a plan change credits the
 * unused paid time.
 */
function PlanChangeNotice({
  current,
  subscriptionId,
  selectedFrequency,
  onBlockedChange,
}: {
  current: IBusinessSubscription;
  subscriptionId: string;
  selectedFrequency: string | null;
  onBlockedChange: (blocked: boolean) => void;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const isActive = current.status === ESubscriptionAssignmentStatus.ACTIVE;
  const blocked = isActive && subscriptionId === current.subscriptionId;
  const sameFrequency = selectedFrequency === (current.selectedFrequency ?? null);

  useEffect(() => {
    onBlockedChange(blocked);
    return () => onBlockedChange(false);
  }, [blocked, onBlockedChange]);

  if (blocked) {
    return (
      <p className="text-sm text-destructive">
        {t(
          sameFrequency
            ? "businessSubscriptions.activate.samePlanActive"
            : "businessSubscriptions.activate.frequencyChangeBlocked",
        )}
      </p>
    );
  }

  if (!current.accessUntil) return null;
  if (new Date(current.accessUntil).getTime() <= Date.now()) return null;
  // Active → plan change credits the unused time; cancelled → billing
  // resumes once the paid time runs out.
  return (
    <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
      {t(
        isActive
          ? "businessSubscriptions.activate.changeCredit"
          : "businessSubscriptions.activate.resumesAfterPaid",
        { date: formatDate(current.accessUntil) },
      )}
    </p>
  );
}
