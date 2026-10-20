import { useEffect, useMemo, useState } from "react";
import {
  createBillingFormSchema,
  updateBillingFormSchema,
  type EIntegrationType,
  type ICompany,
  type IPaginatedResponse,
  type TBillingInvoiceSettings,
  type TCreateBillingData,
  type TCreateBillingLineItemData,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type MutationOpComponentProps } from "~/ops";
import type { TBillingWithDetails } from "../api";
import { ConversionRateHint } from "./conversion-rate-input";
import { FilingChoice, useEnabledIntegrations } from "./filing-choice";
import {
  TaxFilingRatesModal,
  authoritiesNeedingRate,
  toTaxFilingRates,
  type TaxFilingRateDrafts,
} from "./tax-filing-rates";
import {
  LineItemsInput,
  type LineItemDraft,
} from "./line-items-input";
import {
  AdditionalInformationInput,
  InvoiceSettingsInput,
  toAdditionalInformation,
  type AdditionalInformationDraft,
  INVOICE_SETTING_KEYS,
} from "./invoice-options-input";
import { useInventorySettings } from "~/features/inventory-settings";
import { useSalesSettings } from "~/features/sales-settings";
import { taxLookupFields } from "~/features/lookups";
import { useProductOptions } from "~/features/products/hooks/use-product-options";
import { useCurrencyFormat } from "~/features/settings";
import { FormSection } from "~/components/form-ui/form-section";

/** Picked into the page store from company and lookups. */
const COMPANIES_OP = "listCompanies";

const CREATE_COPY = {
  title: "billings.create.title",
  description: "billings.create.description",
  submit: "billings.create.submit",
  submitting: "billings.create.submitting",
  failed: "billings.create.failed",
} as const;

const EDIT_COPY = {
  title: "billings.edit.title",
  description: "billings.edit.description",
  submit: "billings.edit.submit",
  submitting: "billings.edit.submitting",
  failed: "billings.edit.failed",
} as const;

/**
 * Single create/edit billing form — edit mode when the op passes a row.
 * Lookups, recipient picker and line items only apply while creating.
 */
export function BillingFormModal({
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
  // New billings start in the currency chosen in Settings.
  const { currency: defaultCurrency } = useCurrencyFormat();
  const row =(payload ?? {}) as Partial<TBillingWithDetails> & { id?: string };
  const isEdit = Boolean(row.id);
  // Opened from a business / client detail page: the company is already known,
  // so the picker is hidden and `listCompanies` never runs.
  const lockedRecipient = !isEdit && Boolean(row.companyId);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-billing-form" : "create-billing-form";

  // Recipients and tax-select values come from ops picked into the page
  // store (company's `listCompanies`, lookups' `getTaxLookups`) — this module
  // never calls those APIs itself.
  // Absent on business / client detail stores, where the recipient is fixed.
  const companiesOp = useMaybeOp(store, COMPANIES_OP);
  // An edit may move the invoice to another recipient until it is filed in
  // production or any of it is paid — the server enforces the same.
  const recipientEditable =
    isEdit &&
    companiesOp?.kind === "query" &&
    !row.submittedToTaxAuthority &&
    !(Number(row.paidAmount) > 0);
  const pickRecipient = (!isEdit && !lockedRecipient) || recipientEditable;
  const { inventoryEnabled } = useInventorySettings();
  const { globalInvoiceSettings } = useSalesSettings();
  const productOptions = useProductOptions(store);
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([]);
  const [lineItemsError, setLineItemsError] = useState(false);
  // Edited outside SchemaForm: a list and a group of toggles, not flat fields.
  const [additionalInformation, setAdditionalInformation] = useState<
    AdditionalInformationDraft[]
  >([]);
  const [invoiceSettings, setInvoiceSettings] =
    useState<TBillingInvoiceSettings>({});
  // Which tax authorities to file the new billing with — none files nowhere.
  const [integrationTypes, setIntegrationTypes] =
    useState<EIntegrationType[]>([]);
  const integrations = useEnabledIntegrations(isOpen && !isEdit);
  // A create ticked for authorities in another currency waits here while
  // their rates are asked for.
  const [pendingCreate, setPendingCreate] =
    useState<TCreateBillingData | null>(null);
  const [rateDrafts, setRateDrafts] = useState<TaxFilingRateDrafts>({});
  const rateAuthorities = pendingCreate
    ? authoritiesNeedingRate(
        integrations.options,
        integrationTypes,
        pendingCreate.billingCurrency,
      )
    : [];

  const confirmRates = () => {
    const taxFilingRates = toTaxFilingRates(rateAuthorities, rateDrafts);
    if (!pendingCreate || !taxFilingRates) return;
    void submit({ ...pendingCreate, taxFilingRates })
      .then(() => {
        setPendingCreate(null);
        close();
      })
      // Back to the form, where the error is shown.
      .catch(() => setPendingCreate(null));
  };

  useEffect(() => {
    if (!isOpen || !pickRecipient) return;
    if (companiesOp?.kind === "query")
      // Server caps `limit` at 100 (paginationQuerySchema) — more is a 400.
      companiesOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pickRecipient]);

  const companies =
    companiesOp?.kind === "query"
      ? ((companiesOp.data as IPaginatedResponse<ICompany> | undefined)?.data ??
          [])
      : [];
  // Only a form with the recipient picker loads these.
  const loading =
    pickRecipient &&
    companiesOp?.kind === "query" &&
    companiesOp.isPending;
  const loadError =
    pickRecipient &&
    companiesOp?.kind === "query" &&
    companiesOp.isError
      ? t("billings.create.loadFailed")
      : null;

  useEffect(() => {
    if (!isOpen) return;
    setLineItems([]);
    setLineItemsError(false);
    setAdditionalInformation(row.additionalInformation ?? []);
    setInvoiceSettings(
      isEdit ? (row.invoiceSettings ?? {}) : globalInvoiceSettings,
    );
    setIntegrationTypes([]);
    setPendingCreate(null);
    setRateDrafts({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row.id, globalInvoiceSettings]);

  const recipientOptions = useMemo(
    () =>
    {
      const options = companies.map((c) => ({
        label: c.companyName || c.ntn || c.id,
        value: c.id,
      }));
      // The current recipient stays selectable even past the first page.
      if (isEdit && row.companyId && !options.some((o) => o.value === row.companyId))
        options.unshift({
          label: row.company?.companyName || row.companyId,
          value: row.companyId,
        });
      return options;
    },
    [companies, isEdit, row.companyId, row.company?.companyName],
  );

  // Shown on the collapsed header, so hidden fields stay discoverable.
  const activeInvoiceSettings = INVOICE_SETTING_KEYS.filter(
    (key) => invoiceSettings[key],
  ).length;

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
          : loadError
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending || loading}>
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.create.loading")}
        </p>
      ) : null}
      {!loading ? (
        <SchemaForm
          key={row.id ?? "create"}
          id={formId}
          schema={isEdit ? updateBillingFormSchema : createBillingFormSchema}
          defaultValues={{
            title: row.title ?? "",
            description: row.description ?? "",
            companyId: row.companyId ?? "",
            type: row.type,
            billingCurrency: row.billingCurrency ?? defaultCurrency,
            conversionRate:
              row.conversionRate != null ? Number(row.conversionRate) : null,
            // String, so it matches the rates picker's option values. The
            // schema coerces it back to a number on submit, which is the type
            // the form's values are declared with.
            taxRate: (row.taxRate != null
              ? String(Number(row.taxRate))
              : "") as unknown as number,
            bedTax: row.bedTax != null ? Number(row.bedTax) : null,
            extraTax: row.extraTax != null ? Number(row.extraTax) : null,
            furtherTax: row.furtherTax != null ? Number(row.furtherTax) : null,
            stWithheldAtSource:
              row.stWithheldAtSource != null
                ? Number(row.stWithheldAtSource)
                : null,
            fedPayable: row.fedPayable != null ? Number(row.fedPayable) : null,
            discount: row.discount != null ? Number(row.discount) : null,
            issueDate: row.issueDate ? new Date(row.issueDate) : undefined,
            dueDate: row.dueDate ? new Date(row.dueDate) : undefined,
            hsCode: row.hsCode ?? "",
            uoM: row.uoM ?? "",
            saleType: row.saleType ?? "",
            sroNo: row.sroNo ?? "",
            itemNo: row.itemNo ?? "",
            notes: row.notes ?? "",
          }}
          fieldConfig={{
            // The six catalogue pickers, defined once in the lookups feature.
            ...taxLookupFields(store, t),
            fedPayable: { label: t("invoiceTax.fedPayable") },
            discount: { label: t("invoiceTax.discount") },
            bedTax: { label: t("invoiceTax.bedTax") },
            extraTax: { label: t("invoiceTax.extraTax") },
            furtherTax: { label: t("invoiceTax.furtherTax") },
            stWithheldAtSource: { label: t("invoiceTax.stWithheldAtSource") },
            billingCurrency: { label: t("common.fields.billingCurrency") },
            // Only a billing outside the default currency converts.
            conversionRate: {
              label: t("billings.fields.conversionRate"),
              hidden: (values) => values.billingCurrency === defaultCurrency,
            },
            title: { label: t("common.fields.title") },
            description: { label: t("common.fields.description") },
            type: { label: t("common.fields.type") },
            notes: { label: t("common.fields.notes") },
            ...(isEdit && !recipientEditable
              ? { companyId: { hidden: true as const } }
              : lockedRecipient
                ? {
                    // Opened from a company page: shown, pre-selected, locked.
                    companyId: {
                      label: t("billings.create.recipient"),
                      options: [
                        {
                          label:
                            row.company?.companyName || row.companyId || "",
                          value: row.companyId ?? "",
                        },
                      ],
                      disabled: true,
                    },
                  }
                : {
                  companyId: {
                    label: t("billings.create.recipient"),
                    options: recipientOptions,
                  },
                }),
          }}
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={async (values) => {
            const extras = {
              additionalInformation: toAdditionalInformation(
                additionalInformation,
              ),
              invoiceSettings,
              // A billing in the default currency carries no rate, whatever
              // the field last held.
              conversionRate:
                values.billingCurrency === defaultCurrency
                  ? null
                  : (values.conversionRate ?? null),
            };
            if (isEdit) {
              await submit({ id: row.id, ...values, ...extras });
              close();
              return;
            }
            const items: TCreateBillingLineItemData[] = lineItems
              .filter((li) => li.description.trim().length > 0)
              .map((li) => ({
                description: li.description.trim(),
                quantity: Number(li.quantity || 0),
                unitPrice: Number(li.unitPrice || 0),
                notes: li.notes.trim() ? li.notes.trim() : null,
                isTaxable: li.isTaxable,
                ...(li.productId ? { productId: li.productId } : {}),
              }));
            if (!items.length) {
              setLineItemsError(true);
              return;
            }
            const create = {
              ...values,
              ...extras,
              lineItems: items,
              integrationTypes,
            } as TCreateBillingData;
            // Authorities filed in another currency need their rate first.
            if (
              authoritiesNeedingRate(
                integrations.options,
                integrationTypes,
                values.billingCurrency,
              ).length
            ) {
              setPendingCreate(create);
              return;
            }
            await submit(create);
            close();
          }}
        >
          {({ fields, form }) => (
            <>
              {/* The general fields are not collapsible — they are the form, so
                  they sit outside the sections rather than behind a toggle. */}
              <div className="sm:col-span-2">{fields.title}</div>
              {isEdit && !recipientEditable ? null : (
                <div className="sm:col-span-2">{fields.companyId}</div>
              )}
              <div className="sm:col-span-2">{fields.description}</div>
              {/* Currency and its rate to the default currency sit together,
                  then the dates. The rate only exists for a billing outside
                  the default currency. */}
              <div className="grid items-start gap-3 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
                {fields.billingCurrency}
                {form.watch("billingCurrency") !== defaultCurrency ? (
                  <div>
                    {fields.conversionRate}
                    <ConversionRateHint
                      currency={form.watch("billingCurrency")}
                      target={defaultCurrency}
                      value={form.watch("conversionRate")}
                      onUse={(rate) =>
                        form.setValue("conversionRate", rate, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      disabled={isPending}
                    />
                  </div>
                ) : null}
                {fields.issueDate}
                {fields.dueDate}
                {form.watch("billingCurrency") !== defaultCurrency ? (
                  <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
                    {t("billings.create.conversion.note", {
                      currency: form.watch("billingCurrency") ?? "",
                      target: defaultCurrency,
                    })}
                  </p>
                ) : null}
              </div>

              <FormSection
                title={t("billings.create.sections.amountAndTax")}
                form={form}
                names={[
                  "type",
                  "taxRate",
                  "bedTax",
                  "extraTax",
                  "furtherTax",
                  "fedPayable",
                  "discount",
                  "stWithheldAtSource",
                ]}
                defaultOpen
              >
                {fields.type}
                {fields.taxRate}
                {fields.bedTax}
                {fields.extraTax}
                {fields.furtherTax}
                {/* FED replaces sales tax when set above zero. */}
                {fields.fedPayable}
                {fields.discount}
                {fields.stWithheldAtSource}
              </FormSection>

              <FormSection
                title={t("billings.create.sections.filingDetails")}
                form={form}
                names={["hsCode", "uoM", "saleType", "sroNo", "itemNo"]}
              >
                {fields.hsCode}
                {fields.uoM}
                {fields.saleType}
                {fields.sroNo}
                {fields.itemNo}
              </FormSection>

              {isEdit ? null : (
                <FormSection
                  title={t("billings.create.sections.lineItems")}
                  form={form}
                  names={["lineItems"]}
                  defaultOpen
                  grid={false}
                >
                  <LineItemsInput
                    items={lineItems}
                    onChange={setLineItems}
                    // A line can name a product once the business keeps stock.
                    products={inventoryEnabled ? productOptions.products : undefined}
                    onProductSearch={productOptions.search}
                  />
                  {lineItemsError && !lineItems.length ? (
                    <p className="text-sm text-destructive">
                      {t("billings.create.lineItem.required")}
                    </p>
                  ) : null}
                </FormSection>
              )}

              <FormSection
                title={t("billings.create.additionalInformation.title")}
                form={form}
                names={["additionalInformation"]}
                grid={false}
                badge={
                  additionalInformation.length > 0 ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      {additionalInformation.length}
                    </span>
                  ) : null
                }
              >
                <AdditionalInformationInput
                  entries={additionalInformation}
                  onChange={setAdditionalInformation}
                />
              </FormSection>

              <FormSection
                title={t("billings.create.invoiceSettings.title")}
                form={form}
                names={["invoiceSettings"]}
                grid={false}
                badge={
                  activeInvoiceSettings > 0 ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      {activeInvoiceSettings}
                    </span>
                  ) : null
                }
              >
                <InvoiceSettingsInput
                  value={invoiceSettings}
                  onChange={setInvoiceSettings}
                />
              </FormSection>

              <div className="sm:col-span-2">{fields.notes}</div>
              {isEdit ? null : (
                <FilingChoice
                  className="sm:col-span-2"
                  options={integrations.options}
                  loading={integrations.loading}
                  value={integrationTypes}
                  onChange={setIntegrationTypes}
                  buyerAuthority={
                    companies.find((c) => c.id === form.watch("companyId"))
                      ?.integrationType ??
                    row.company?.integrationType ??
                    null
                  }
                />
              )}
            </>
          )}
        </SchemaForm>
      ) : null}
      <TaxFilingRatesModal
        open={pendingCreate !== null}
        authorities={rateAuthorities}
        billingCurrency={pendingCreate?.billingCurrency ?? ""}
        value={rateDrafts}
        onChange={setRateDrafts}
        onConfirm={confirmRates}
        onCancel={() => setPendingCreate(null)}
        isPending={isPending}
      />
    </Modal>
  );
}
