import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  createSupplierPaymentSchema,
  ESupplierPaymentMethod,
  type ISupplierPayment,
  type TCreateSupplierPaymentData,
  type TUpdateSupplierPaymentData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useSupplierOptions } from "~/features/suppliers";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "~/features/purchases";
import { useCashAccountOptions } from "~/features/cash-accounts/hooks/use-cash-account-options";
import { useI18n } from "~/hooks";
import { allocatedTotal, type TAllocationDrafts } from "~/lib/allocation-drafts";
import { useOp, type MutationOpComponentProps } from "~/ops";
import {
  PaymentAllocationsInput,
  toAllocationsPayload,
} from "./payment-allocations-input";

const CREATE_COPY = {
  title: "supplierPayments.create.title",
  description: "supplierPayments.create.description",
  submit: "supplierPayments.create.submit",
  submitting: "supplierPayments.create.submitting",
  failed: "supplierPayments.create.failed",
} as const;

const EDIT_COPY = {
  title: "supplierPayments.edit.title",
  description: "supplierPayments.edit.description",
  submit: "supplierPayments.edit.submit",
  submitting: "supplierPayments.edit.submitting",
  failed: "supplierPayments.edit.failed",
} as const;

/** The header fields — the allocations are a list, kept beside the form. */
const headerSchema = createSupplierPaymentSchema.omit({ allocations: true });

export function isSupplierPayment(value: unknown): value is ISupplierPayment {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "unallocatedAmount" in value,
  );
}

/** Single create/edit form — edit mode when the op passes a draft payment. */
export function SupplierPaymentFormModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const { suppliers, search: searchSuppliers } = useSupplierOptions(store);
  const cash = useCashAccountOptions(store);
  // The list's rows carry no allocations; the edit form reads them from the detail.
  const detail = useOp(store, "getSupplierPayment");
  const row = isSupplierPayment(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit
    ? "edit-supplier-payment-form"
    : "create-supplier-payment-form";

  const loaded =
    detail.kind === "query" && isSupplierPayment(detail.data)
      ? detail.data
      : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingAllocations = isEdit && !saved;

  const [drafts, setDrafts] = useState<TAllocationDrafts>({});

  useEffect(() => {
    if (isOpen) cash.search("");
    if (!isOpen || !row) return;
    if (detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setDrafts(
      Object.fromEntries(
        (saved?.allocations ?? []).map((allocation) => [
          allocation.purchaseId,
          String(allocation.amount),
        ]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  // The payment's own supplier stays listed even if it has since been blocked.
  const supplierList = [
    ...(row?.supplier && !suppliers.some((s) => s.id === row.supplierId)
      ? [row.supplier]
      : []),
    ...suppliers,
  ];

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
          <Button
            type="submit"
            form={formId}
            disabled={isPending || loadingAllocations}
          >
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={headerSchema}
        defaultValues={{
          supplierId: row?.supplierId ?? "",
          currency: money.currency,
          conversionRate: money.conversionRate,
          paymentDate: row?.paymentDate ? new Date(row.paymentDate) : new Date(),
          method: row?.method ?? ESupplierPaymentMethod.CASH,
          amount: row?.amount ?? 0,
          cashAccountId: row?.cashAccountId ?? "",
          chequeNo: row?.chequeNo ?? null,
          chequeDate: row?.chequeDate ? new Date(row.chequeDate) : null,
          reference: row?.reference ?? null,
          withholdingTaxAmount: row?.withholdingTaxAmount ?? 0,
          withholdingTaxRate: row?.withholdingTaxRate ?? 0,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          supplierId: {
            // The list may be longer than one page of options.
            onSearch: searchSuppliers,
            label: t("supplierPayments.fields.supplier"),
            placeholder: t("supplierPayments.fields.supplierPlaceholder"),
            options: supplierList.map((supplier) => ({
              value: supplier.id,
              label: `${supplier.name} (${supplier.code})`,
            })),
          },
          paymentDate: {
            label: t("supplierPayments.fields.paymentDate"),
            maxDate: new Date(),
          },
          method: {
            label: t("supplierPayments.fields.method"),
            options: Object.values(ESupplierPaymentMethod).map((value) => ({
              value,
              label: t(`supplierPayments.methods.${value}`),
            })),
          },
          // Only the accounts kept in the document's own currency.
          cashAccountId: {
            label: t("supplierPayments.fields.cashAccount"),
            placeholder: t("cashAccounts.pickerPlaceholder"),
            options: (values) => cash.forCurrency(values.currency),
            onSearch: cash.search,
          },
          amount: { label: t("supplierPayments.fields.amount") },
          // A cheque is identified by its number and date; nothing else has one.
          chequeNo: {
            label: t("supplierPayments.fields.chequeNo"),
            hidden: (values) =>
              values.method !== ESupplierPaymentMethod.CHEQUE &&
              values.method !== ESupplierPaymentMethod.CHECK,
          },
          chequeDate: {
            label: t("supplierPayments.fields.chequeDate"),
            hidden: (values) =>
              values.method !== ESupplierPaymentMethod.CHEQUE &&
              values.method !== ESupplierPaymentMethod.CHECK,
          },
          reference: {
            label: t("supplierPayments.fields.reference"),
            hidden: (values) => values.method === ESupplierPaymentMethod.CASH,
          },
          withholdingTaxAmount: {
            label: t("supplierPayments.fields.withholdingTaxAmount"),
          },
          withholdingTaxRate: {
            label: t("supplierPayments.fields.withholdingTaxRate"),
          },
          notes: { label: t("supplierPayments.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = {
            ...values,
            // A document in the base currency carries no rate.
            conversionRate: conversionRateFor(
              values.currency,
              values.conversionRate,
            ),
            allocations: toAllocationsPayload(drafts),
          };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateSupplierPaymentData & {
              id: string;
            });
          } else {
            await submit(body as TCreateSupplierPaymentData);
          }
          close();
        }}
      >
        {({ fields, form }) => {
          const supplierId = form.watch("supplierId") ?? "";
          // What there is to allocate: the money paid plus the tax withheld.
          const available =
            Number(form.watch("amount") || 0) +
            Number(form.watch("withholdingTaxAmount") || 0);
          return (
            <>
              {fields.supplierId}
              <DocumentCurrencyFields
                currencyField={fields.currency}
                rateField={fields.conversionRate}
                currency={form.watch("currency")}
                rate={form.watch("conversionRate")}
                onRate={(rate) =>
                  form.setValue("conversionRate", rate, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                disabled={isPending}
              />
              {fields.paymentDate}
              {fields.method}
              {fields.amount}
              {fields.cashAccountId}
              {fields.chequeNo}
              {fields.chequeDate}
              {fields.reference}
              {fields.withholdingTaxRate}
              {fields.withholdingTaxAmount}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("supplierPayments.allocations.title")}
                defaultOpen
                grid={false}
                invalid={allocatedTotal(drafts) > available + 0.005}
              >
                {loadingAllocations ? (
                  <p className="text-sm text-muted-foreground">
                    {t("common.status.loading")}
                  </p>
                ) : (
                  <PaymentAllocationsInput
                    store={store}
                    supplierId={supplierId}
                    currency={form.watch("currency") ?? ""}
                    available={available}
                    drafts={drafts}
                    onChange={setDrafts}
                    onSupplierChange={() => setDrafts({})}
                  />
                )}
              </FormSection>
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
