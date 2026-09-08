import {
  createSubscriptionSchema,
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
  type ISubscription,
  type TCreateSubscriptionData,
  type TUpdateSubscriptionData,
  updateSubscriptionSchema,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import {
  CURRENCY_LABEL_KEYS,
  CURRENCY_OPTIONS,
  STATUS_LABEL_KEYS,
  STATUS_OPTIONS,
} from "./options";
import { FeaturesPicker, FrequencyPicker } from "./subscription-pickers";

const DEFAULT_COLOR = "#3366ff";

const CREATE_COPY = {
  title: "subscriptions.create.title",
  description: "subscriptions.create.description",
  submit: "subscriptions.create.submit",
  submitting: "subscriptions.create.submitting",
  failed: "subscriptions.create.failed",
} as const;

const EDIT_COPY = {
  title: "subscriptions.edit.title",
  description: "subscriptions.edit.description",
  submit: "subscriptions.edit.submit",
  submitting: "subscriptions.edit.submitting",
  failed: "subscriptions.edit.failed",
} as const;

const ALLOWED_FEATURES = new Set(Object.values(ESubscriptionFeatures));

function sanitizeFeatures(values: string[] | undefined): ESubscriptionFeatures[] {
  return (values ?? []).filter((v): v is ESubscriptionFeatures =>
    ALLOWED_FEATURES.has(v as ESubscriptionFeatures),
  );
}

export function isSubscription(value: unknown): value is ISubscription {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "title" in value &&
      "features" in value,
  );
}

/**
 * Single create/edit plan form. Edit mode is entered when the op passes an
 * existing subscription as `payload`; otherwise the modal creates a new plan.
 */
export function SubscriptionFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isSubscription(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-subscription-form" : "create-subscription-form";

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(copy.failed)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending
              ? t(copy.submitting)
              : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={isEdit ? updateSubscriptionSchema : createSubscriptionSchema}
        defaultValues={{
          title: row?.title ?? "",
          description: row?.description ?? null,
          status: row?.status ?? ESubscriptionStatus.ACTIVE,
          sortOrder: row?.sortOrder ?? null,
          color: row?.color ?? DEFAULT_COLOR,
          price: row?.price ?? 0,
          discountPercentage: row?.discountPercentage ?? null,
          integrationFee: row?.integrationFee ?? null,
          yearlyDiscount: row?.yearlyDiscount ?? null,
          frequency: row?.frequency ?? [ESubscriptionFrequency.MONTHLY],
          features: sanitizeFeatures(row?.features as string[] | undefined),
          integrationTypes: row?.integrationTypes ?? [],
          autoRenewal: row?.autoRenewal ?? false,
          trialPeriod: row?.trialPeriod ?? null,
          billingCurrency:
            row?.billingCurrency ?? ESubscriptionBillingCurrency.USD,
        }}
        fieldConfig={{
          title: { label: t("subscriptions.fields.title") },
          description: { label: t("subscriptions.fields.description") },
          sortOrder: { label: t("subscriptions.fields.sortOrder") },
          price: { label: t("subscriptions.fields.price") },
          discountPercentage: { label: t("subscriptions.fields.discount") },
          integrationFee: { label: t("subscriptions.fields.integrationFee") },
          yearlyDiscount: { label: t("subscriptions.fields.yearlyDiscount") },
          trialPeriod: { label: t("subscriptions.fields.trialDays") },
          autoRenewal: { label: t("subscriptions.fields.autoRenewal") },
          status: {
            label: t("subscriptions.fields.status"),
            options: STATUS_OPTIONS.map((value) => ({
              label: t(STATUS_LABEL_KEYS[value]),
              value,
            })),
          },
          billingCurrency: {
            label: t("subscriptions.fields.billingCurrency"),
            options: CURRENCY_OPTIONS.map((value) => ({
              label: t(CURRENCY_LABEL_KEYS[value]),
              value,
            })),
          },
          color: {
            label: t("subscriptions.fields.color"),
            render: ({ name, field, disabled }) => (
              <input
                id={name}
                type="color"
                disabled={disabled}
                value={field.value || DEFAULT_COLOR}
                onChange={(e) => field.onChange(e.target.value)}
              />
            ),
          },
          frequency: { hidden: true },
          features: { hidden: true },
          integrationTypes: { hidden: true },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          if (row) {
            await submit({ id: row.id, ...values } as TUpdateSubscriptionData & {
              id: string;
            });
          } else {
            await submit(values as TCreateSubscriptionData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            {fields.title}
            {fields.description}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.status}
              {fields.sortOrder}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.price}
              <div className="grid gap-1.5">
                <label className="text-sm font-medium" htmlFor="color">
                  {t("subscriptions.fields.color")}
                </label>
                {fields.color}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.discountPercentage}
              {fields.yearlyDiscount}
            </div>
            {fields.integrationFee}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.trialPeriod}
              {fields.billingCurrency}
            </div>
            <FrequencyPicker
              value={form.watch("frequency") ?? []}
              onChange={(next) =>
                form.setValue("frequency", next, { shouldValidate: true })
              }
            />
            <FeaturesPicker
              value={form.watch("features") ?? []}
              onChange={(next) =>
                form.setValue("features", next, { shouldValidate: true })
              }
            />
            {fields.autoRenewal}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
