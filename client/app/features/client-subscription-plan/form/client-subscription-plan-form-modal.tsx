import { useEffect, useState } from "react";
import {
  createClientSubscriptionPlanSchema,
  EClientSubscriptionBillingFrequency,
  EClientSubscriptionExpiry,
  updateClientSubscriptionPlanSchema,
  type EIntegrationType,
  type IClientSubscriptionPlan,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { taxLookupFields } from "~/features/lookups";
import { useCurrencyFormat } from "~/features/settings";
import { FormSection } from "~/components/form-ui/form-section";
import {
  FilingChoice,
  useEnabledIntegrations,
} from "~/features/billings/form/filing-choice";

const DEFAULT_COLOR = "#3366ff";


/** Optional text fields the form holds as "" — sent as null. */
const NULLABLE_TEXT = [
  "description",
  "saleType",
  "uoM",
  "hsCode",
  "sroNo",
  "itemNo",
  "termsAndConditions",
] as const;

const enumOptions = (values: string[]) =>
  values.map((value) => ({ label: value, value }));

function isPlan(value: unknown): value is IClientSubscriptionPlan {
  return Boolean(
    value && typeof value === "object" && "id" in value && "title" in value,
  );
}

/**
 * Single create/edit client-plan form. Edit mode when the op passes an
 * existing plan as `payload`.
 */
export function ClientSubscriptionPlanFormModal({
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
  const row = isPlan(payload) ? payload : null;
  const copy = row ? "edit" : "create";
  // Where this plan's invoices are filed — kept in the plan's `settings`.
  const [integrationTypes, setIntegrationTypes] =
    useState<EIntegrationType[]>([]);
  const integrations = useEnabledIntegrations(isOpen);
  useEffect(() => {
    if (!isOpen) return;
    // A plan saved before this was a list carries one `sendToIntegration`.
    const legacy = row?.settings?.sendToIntegration as
      | EIntegrationType
      | null
      | undefined;
    setIntegrationTypes(
      (row?.settings?.integrationTypes as EIntegrationType[] | undefined) ??
        (legacy ? [legacy] : []),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);
  const formId = row ? "edit-client-plan-form" : "create-client-plan-form";
  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(`clientSubscriptionPlans.${copy}.title`)}
      description={t(`clientSubscriptionPlans.${copy}.description`)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(`clientSubscriptionPlans.${copy}.failed`)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending
              ? t(`clientSubscriptionPlans.${copy}.submitting`)
              : t(`clientSubscriptionPlans.${copy}.submit`)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={
          row ? updateClientSubscriptionPlanSchema : createClientSubscriptionPlanSchema
        }
        defaultValues={{
          title: row?.title ?? "",
          description: row?.description ?? "",
          enabled: row?.enabled ?? true,
          sortOrder: row?.sortOrder ?? 0,
          color: row?.color ?? DEFAULT_COLOR,
          price: row?.price ?? null,
          signupFee: row?.signupFee ?? 0,
          cancellationFee: row?.cancellationFee ?? 0,
          discountPercentage: row?.discountPercentage ?? 0,
          trialPeriod: row?.trialPeriod ?? null,
          billingFrequency:
            row?.billingFrequency ?? EClientSubscriptionBillingFrequency.MONTHLY,
          expiry: row?.expiry ?? EClientSubscriptionExpiry.NEVER,
          billingStartDay: row?.billingStartDay ?? null,
          prorate: row?.prorate ?? false,
          billingCurrency:
            row?.billingCurrency ?? defaultCurrency,
          termsAndConditions: row?.termsAndConditions ?? "",
          saleType: row?.saleType ?? "Services",
          uoM: row?.uoM ?? "Numbers, pieces, units",
          hsCode: row?.hsCode ?? "9807.0000",
          taxRate: row?.taxRate ?? 5,
          sroNo: row?.sroNo ?? "",
          itemNo: row?.itemNo ?? "",
          extraTax: row?.extraTax ?? null,
          furtherTax: row?.furtherTax ?? null,
          stWithheldAtSource: row?.stWithheldAtSource ?? null,
          fedPayable: row?.fedPayable ?? null,
        }}
        fieldConfig={{
          title: { label: t("clientSubscriptionPlans.fields.title") },
          description: {
            type: "textarea",
            label: t("clientSubscriptionPlans.fields.description"),
          },
          enabled: { label: t("clientSubscriptionPlans.fields.enabled") },
          sortOrder: { label: t("clientSubscriptionPlans.fields.sortOrder") },
          color: {
            label: t("clientSubscriptionPlans.fields.color"),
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
          price: { label: t("clientSubscriptionPlans.fields.price") },
          signupFee: { label: t("clientSubscriptionPlans.fields.signupFee") },
          cancellationFee: {
            label: t("clientSubscriptionPlans.fields.cancellationFee"),
          },
          discountPercentage: {
            label: t("clientSubscriptionPlans.fields.discount"),
          },
          trialPeriod: { label: t("clientSubscriptionPlans.fields.trialDays") },
          billingFrequency: {
            type: "select",
            label: t("clientSubscriptionPlans.fields.billingFrequency"),
            options: enumOptions(Object.values(EClientSubscriptionBillingFrequency)),
          },
          expiry: {
            type: "select",
            label: t("clientSubscriptionPlans.fields.expiry"),
            options: enumOptions(Object.values(EClientSubscriptionExpiry)),
          },
          billingStartDay: {
            label: t("clientSubscriptionPlans.fields.billingStartDay"),
          },
          prorate: { label: t("clientSubscriptionPlans.fields.prorate") },
          billingCurrency: {
            label: t("clientSubscriptionPlans.fields.billingCurrency"),
          },
          termsAndConditions: {
            type: "textarea",
            label: t("clientSubscriptionPlans.fields.termsAndConditions"),
          },
          // Percentages of the subtotal, seeded onto every invoice the plan raises.
          extraTax: { type: "number", label: t("invoiceTax.extraTax") },
          furtherTax: { type: "number", label: t("invoiceTax.furtherTax") },
          stWithheldAtSource: {
            type: "number",
            label: t("invoiceTax.stWithheldAtSource"),
          },
          // The six catalogue pickers, defined once in the lookups feature.
          ...taxLookupFields(store, t),
          fedPayable: { type: "number", label: t("invoiceTax.fedPayable") },
          // Stored but not edited here.
          pricePeriod: { hidden: true },
          calculatedPrice: { hidden: true },
          paymentPreference: { hidden: true },
          annualFeeDate: { hidden: true },
          settings: { hidden: true },
          accessFeatures: { hidden: true },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          const body: Record<string, unknown> = {
            ...values,
            // Always written, so the plan's invoices follow this choice —
            // only authorities filed in the plan's currency, since its
            // invoices are raised unattended, with no one to give a rate.
            settings: {
              ...(row?.settings ?? {}),
              integrationTypes: integrationTypes.filter((type) =>
                integrations.options.some(
                  (option) =>
                    option.type === type &&
                    option.currency === values.billingCurrency,
                ),
              ),
            },
          };
          for (const key of NULLABLE_TEXT) {
            if (body[key] === "") body[key] = null;
          }
          await submit(row ? { id: row.id, ...body } : body);
          close();
        }}
      >
        {({ fields, form }) => {
          return (
            <>
              {fields.title}
              {fields.description}
              {/* Same rhythm as the subscription form: one pair per row,
                  the switches on rows of their own after the inputs. */}
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.price}
                <div className="grid gap-1.5">
                  <label className="text-sm font-medium" htmlFor="color">
                    {t("clientSubscriptionPlans.fields.color")}
                  </label>
                  {fields.color}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.signupFee}
                {fields.cancellationFee}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.discountPercentage}
                {fields.trialPeriod}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.billingFrequency}
                {fields.expiry}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.billingStartDay}
                {fields.billingCurrency}
              </div>
              {fields.sortOrder}
              {fields.enabled}
              {fields.prorate}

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

              <div className="grid gap-1">
                <FilingChoice
                  options={integrations.options.filter(
                    (option) =>
                      option.currency === form.watch("billingCurrency"),
                  )}
                  loading={integrations.loading}
                  value={integrationTypes}
                  onChange={setIntegrationTypes}
                  noneHint={t("clientSubscriptionPlans.filingNoneHint")}
                />
                <p className="text-xs text-muted-foreground">
                  {t("clientSubscriptionPlans.filingCurrencyHint", {
                    currency: form.watch("billingCurrency") ?? "",
                  })}
                </p>
              </div>

              {fields.termsAndConditions}
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
