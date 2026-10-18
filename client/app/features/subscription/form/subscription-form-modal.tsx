import {
  createSubscriptionSchema,
  type EIntegrationType,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
  type ISubscription,
  type TCreateSubscriptionData,
  type TUpdateSubscriptionData,
  updateSubscriptionSchema,
} from "@payback-billing/contracts";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import {
  CURRENCY_LABEL_KEYS,
  CURRENCY_OPTIONS,
  STATUS_LABEL_KEYS,
  STATUS_OPTIONS,
} from "./options";
import {
  FeaturesPicker,
  FrequencyPicker,
  IntegrationTypesPicker,
} from "./subscription-pickers";
import {
  FilingChoice,
  useEnabledIntegrations,
} from "~/features/billings/form/filing-choice";
import { taxLookupFields } from "~/features/lookups";
import { useCurrencyFormat } from "~/features/settings";
import { FormSection } from "~/components/form-ui/form-section";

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
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  // New plans start in the currency chosen in Settings.
  const { currency: defaultCurrency } = useCurrencyFormat();
  const row = isSubscription(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-subscription-form" : "create-subscription-form";
  // Where this plan's invoices are filed — kept in the plan's `settings`.
  const [filingTypes, setFilingTypes] = useState<EIntegrationType[]>([]);
  const integrations = useEnabledIntegrations(isOpen);
  useEffect(() => {
    if (!isOpen) return;
    setFilingTypes(
      (row?.settings?.integrationTypes as EIntegrationType[] | undefined) ?? [],
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);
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
          supportsCustomDomain: row?.supportsCustomDomain ?? false,
          trialPeriod: row?.trialPeriod ?? null,
          billingCurrency:
            row?.billingCurrency ?? defaultCurrency,
          saleType: row?.saleType ?? "Services",
          uoM: row?.uoM ?? "Numbers, pieces, units",
          hsCode: row?.hsCode ?? "9807.0000",
          taxRate: row?.taxRate ?? 5,
          sroNo: row?.sroNo ?? null,
          itemNo: row?.itemNo ?? null,
          extraTax: row?.extraTax ?? null,
          fedPayable: row?.fedPayable ?? null,
          furtherTax: row?.furtherTax ?? null,
          stWithheldAtSource: row?.stWithheldAtSource ?? null,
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
          // Without this the business is limited to a label under the platform
          // domain; with it, it may point a domain it owns at the app.
          supportsCustomDomain: {
            label: t("subscriptions.fields.supportsCustomDomain"),
          },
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
          settings: { hidden: true },
          // The six catalogue pickers, defined once in the lookups feature.
          ...taxLookupFields(store, t),
          fedPayable: { label: t("invoiceTax.fedPayable") },
          extraTax: { label: t("invoiceTax.extraTax") },
          furtherTax: { label: t("invoiceTax.furtherTax") },
          stWithheldAtSource: { label: t("invoiceTax.stWithheldAtSource") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          // Always written, so the plan's invoices follow this choice.
          const body = {
            ...values,
            settings: {
              ...(row?.settings ?? {}),
              // Only authorities filed in the plan's currency: its invoices
              // are raised unattended, with no one to give a rate.
              integrationTypes: filingTypes.filter((type) =>
                integrations.options.some(
                  (option) =>
                    option.type === type &&
                    option.currency === values.billingCurrency,
                ),
              ),
            },
          };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateSubscriptionData & {
              id: string;
            });
          } else {
            await submit(body as TCreateSubscriptionData);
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
            <IntegrationTypesPicker
              value={form.watch("integrationTypes") ?? []}
              onChange={(next) =>
                form.setValue("integrationTypes", next, { shouldValidate: true })
              }
            />
            {fields.autoRenewal}
            {fields.supportsCustomDomain}
            {/* Where this plan's invoices are filed — the platform's own tax
                authorities, kept in the plan's `settings`. */}
            <div className="grid gap-1">
              <FilingChoice
                options={integrations.options.filter(
                  (option) => option.currency === form.watch("billingCurrency"),
                )}
                loading={integrations.loading}
                value={filingTypes}
                onChange={setFilingTypes}
                noneHint={t("clientSubscriptionPlans.filingNoneHint")}
              />
              <p className="text-xs text-muted-foreground">
                {t("clientSubscriptionPlans.filingCurrencyHint", {
                  currency: form.watch("billingCurrency") ?? "",
                })}
              </p>
            </div>
            {/* Split in two: the filing identifiers, and the rates that
                seed every invoice this plan raises. */}
            <FormSection
              title={t("billings.create.sections.filingDetails")}
              form={form}
              names={[
                  "saleType",
                  "hsCode",
                  "uoM",
                  "sroNo",
                  "itemNo",
                ]}
            >
              {fields.saleType}
              {fields.hsCode}
              {fields.uoM}
              {fields.sroNo}
              {fields.itemNo}
            </FormSection>

            <FormSection
              title={t("billings.create.sections.amountAndTax")}
              form={form}
              names={[
                  "taxRate",
                  "extraTax",
                  "furtherTax",
                  "fedPayable",
                  "stWithheldAtSource",
                ]}
            >
              {fields.taxRate}
              {fields.extraTax}
              {fields.furtherTax}
              {/* FED replaces sales tax when set above zero. */}
              {fields.fedPayable}
              {fields.stWithheldAtSource}
            </FormSection>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
