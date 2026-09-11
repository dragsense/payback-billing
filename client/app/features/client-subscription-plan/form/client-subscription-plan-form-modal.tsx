import { useEffect } from "react";
import {
  createClientSubscriptionPlanSchema,
  EClientSubscriptionBillingFrequency,
  EClientSubscriptionExpiry,
  ESubscriptionBillingCurrency,
  updateClientSubscriptionPlanSchema,
  type IClientSubscriptionPlan,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import type { TTaxLookups } from "~/features/lookups";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

const DEFAULT_COLOR = "#3366ff";

/** Tax-select values — lookups' `getTaxLookups`, picked into the page store. */
const TAX_LOOKUPS_OP = "getTaxLookups";

type LookupKey = keyof TTaxLookups;

const EMPTY_LOOKUPS: TTaxLookups = {
  saleType: [],
  uoM: [],
  hsCode: [],
  sroNo: [],
  itemNo: [],
};

/** Optional text fields the form holds as "" — sent as null. */
const NULLABLE_TEXT = [
  "description",
  "saleType",
  "uoM",
  "hsCode",
  "sroNo",
  "itemNo",
  "extraTax",
  "furtherTax",
  "stWithheldAtSource",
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
  const row = isPlan(payload) ? payload : null;
  const copy = row ? "edit" : "create";
  const formId = row ? "edit-client-plan-form" : "create-client-plan-form";
  const lookupsOp = useOp(store, TAX_LOOKUPS_OP);

  useEffect(() => {
    if (isOpen && lookupsOp.kind === "query") lookupsOp.setParams({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const lookups =
    (lookupsOp.kind === "query"
      ? (lookupsOp.data as TTaxLookups | undefined)
      : undefined) ?? EMPTY_LOOKUPS;

  /** Keeps the saved value selectable even if it is no longer in the lookup. */
  const lookupOptions = (key: LookupKey, current?: string | null) => {
    const values = lookups[key];
    const all =
      current && !values.includes(current) ? [current, ...values] : values;
    return [
      { label: t("common.status.dash"), value: "" },
      ...all.map((v) => ({ label: v, value: v })),
    ];
  };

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
            row?.billingCurrency ?? ESubscriptionBillingCurrency.USD,
          termsAndConditions: row?.termsAndConditions ?? "",
          saleType: row?.saleType ?? "Services",
          uoM: row?.uoM ?? "Numbers, pieces, units",
          hsCode: row?.hsCode ?? "9807.0000",
          taxRate: row?.taxRate ?? 5,
          sroNo: row?.sroNo ?? "",
          itemNo: row?.itemNo ?? "",
          extraTax: row?.extraTax ?? "",
          furtherTax: row?.furtherTax ?? "",
          stWithheldAtSource: row?.stWithheldAtSource ?? "",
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
          saleType: {
            type: "select",
            label: t("invoiceTax.saleType"),
            options: lookupOptions("saleType", row?.saleType ?? "Services"),
          },
          uoM: {
            type: "select",
            label: t("invoiceTax.uoM"),
            options: lookupOptions("uoM", row?.uoM ?? "Numbers, pieces, units"),
          },
          hsCode: {
            type: "select",
            label: t("invoiceTax.hsCode"),
            options: lookupOptions("hsCode", row?.hsCode ?? "9807.0000"),
          },
          taxRate: { type: "number", label: t("invoiceTax.taxRate") },
          sroNo: {
            type: "select",
            label: t("invoiceTax.sroNo"),
            options: lookupOptions("sroNo", row?.sroNo),
          },
          itemNo: {
            type: "select",
            label: t("invoiceTax.itemNo"),
            options: lookupOptions("itemNo", row?.itemNo),
          },
          extraTax: { label: t("invoiceTax.extraTax") },
          furtherTax: { label: t("invoiceTax.furtherTax") },
          stWithheldAtSource: { label: t("invoiceTax.stWithheldAtSource") },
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
          const body: Record<string, unknown> = { ...values };
          for (const key of NULLABLE_TEXT) {
            if (body[key] === "") body[key] = null;
          }
          await submit(row ? { id: row.id, ...body } : body);
          close();
        }}
      >
        {({ fields }) => {
          return (
            <>
              {fields.title}
              {fields.description}
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.enabled}
                {fields.sortOrder}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.price}
                <div className="grid gap-1.5">
                  <label className="text-sm font-medium" htmlFor="color">
                    {t("clientSubscriptionPlans.fields.color")}
                  </label>
                  {fields.color}
                </div>
                {fields.signupFee}
                {fields.cancellationFee}
                {fields.discountPercentage}
                {fields.trialPeriod}
                {fields.billingFrequency}
                {fields.expiry}
                {fields.billingStartDay}
                {fields.billingCurrency}
              </div>
              {fields.prorate}

              <fieldset className="grid gap-4 rounded-lg border p-4">
                <legend className="px-1 text-sm font-medium">
                  {t("invoiceTax.title")}
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {fields.saleType}
                  {fields.taxRate}
                  {fields.hsCode}
                  {fields.uoM}
                  {fields.sroNo}
                  {fields.itemNo}
                  {fields.extraTax}
                  {fields.furtherTax}
                  {fields.stWithheldAtSource}
                </div>
              </fieldset>

              {fields.termsAndConditions}
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
