import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  EPaymentMethod,
  createClientReceiptSchema,
  type IClientReceipt,
  type TCreateClientReceiptData,
  type TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "~/features/purchases";
import {
  clientName,
  useClientOptions,
} from "~/features/sales-documents/hooks/use-client-options";
import { useCashAccountOptions } from "~/features/cash-accounts/hooks/use-cash-account-options";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import {
  ReceiptAllocationsInput,
  allocatedTotal,
  toAllocationsPayload,
  type AllocationDrafts,
} from "./receipt-allocations-input";

const CREATE_COPY = {
  title: "clientReceipts.create.title",
  description: "clientReceipts.create.description",
  submit: "clientReceipts.create.submit",
  submitting: "clientReceipts.create.submitting",
  failed: "clientReceipts.create.failed",
} as const;

const EDIT_COPY = {
  title: "clientReceipts.edit.title",
  description: "clientReceipts.edit.description",
  submit: "clientReceipts.edit.submit",
  submitting: "clientReceipts.edit.submitting",
  failed: "clientReceipts.edit.failed",
} as const;

/** The header fields — the allocations are a list, kept beside the form. */
const headerSchema = createClientReceiptSchema.omit({ allocations: true });

export function isClientReceipt(value: unknown): value is IClientReceipt {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "unallocatedAmount" in value,
  );
}

/** Single create/edit form — edit mode when the op passes a draft receipt. */
export function ClientReceiptFormModal({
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
  const clients = useClientOptions(store);
  const cash = useCashAccountOptions(store);
  // The list's rows carry no allocations; the edit form reads them from the detail.
  const detail = useOp(store, "getClientReceipt");
  const row = isClientReceipt(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-client-receipt-form" : "create-client-receipt-form";

  const loaded =
    detail.kind === "query" && isClientReceipt(detail.data) ? detail.data : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingAllocations = isEdit && !saved;

  const [drafts, setDrafts] = useState<AllocationDrafts>({});

  useEffect(() => {
    if (!isOpen) return;
    clients.search("");
    cash.search("");
    if (row && detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setDrafts(
      Object.fromEntries(
        (saved?.allocations ?? []).map((allocation) => [
          allocation.billingId,
          String(allocation.amount),
        ]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  // The receipt's own client stays listed even if the search has moved on.
  const clientOptions = [
    ...(row?.company && !clients.options.some((c) => c.value === row.companyId)
      ? [{ value: row.companyId, label: clientName(row.company) }]
      : []),
    ...clients.options,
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
          companyId: row?.companyId ?? "",
          currency: money.currency,
          conversionRate: money.conversionRate,
          receiptDate: row?.receiptDate ? new Date(row.receiptDate) : new Date(),
          method: row?.method ?? EPaymentMethod.CASH,
          amount: row?.amount ?? 0,
          cashAccountId: row?.cashAccountId ?? null,
          chequeNo: row?.chequeNo ?? null,
          chequeDate: row?.chequeDate ? new Date(row.chequeDate) : null,
          reference: row?.reference ?? null,
          withholdingTaxAmount: row?.withholdingTaxAmount ?? 0,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          companyId: {
            label: t("clientReceipts.fields.client"),
            placeholder: t("clientReceipts.fields.clientPlaceholder"),
            options: clientOptions,
            onSearch: clients.search,
          },
          receiptDate: {
            label: t("clientReceipts.fields.receiptDate"),
            maxDate: new Date(),
          },
          method: {
            label: t("clientReceipts.fields.method"),
            options: Object.values(EPaymentMethod).map((value) => ({
              value,
              label: t(`billings.paymentMethods.${value}`),
            })),
          },
          // Only the accounts kept in the document's own currency.
          cashAccountId: {
            label: t("clientReceipts.fields.cashAccount"),
            placeholder: t("cashAccounts.pickerPlaceholder"),
            options: (values) => cash.forCurrency(values.currency),
            onSearch: cash.search,
          },
          amount: { label: t("clientReceipts.fields.amount") },
          // A cheque is identified by its number and date; nothing else has one.
          chequeNo: {
            label: t("clientReceipts.fields.chequeNo"),
            hidden: (values) => values.method !== EPaymentMethod.CHECK,
          },
          chequeDate: {
            label: t("clientReceipts.fields.chequeDate"),
            hidden: (values) => values.method !== EPaymentMethod.CHECK,
          },
          reference: {
            label: t("clientReceipts.fields.reference"),
            hidden: (values) => values.method === EPaymentMethod.CASH,
          },
          withholdingTaxAmount: {
            label: t("clientReceipts.fields.withholdingTaxAmount"),
          },
          notes: { label: t("clientReceipts.fields.notes") },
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
            await submit({ id: row.id, ...body } as TUpdateClientReceiptData & {
              id: string;
            });
          } else {
            await submit(body as TCreateClientReceiptData);
          }
          close();
        }}
      >
        {({ fields, form }) => {
          const companyId = form.watch("companyId") ?? "";
          // What there is to allocate: the money received plus the tax withheld.
          const available =
            Number(form.watch("amount") || 0) +
            Number(form.watch("withholdingTaxAmount") || 0);
          return (
            <>
              {fields.companyId}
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
              {fields.receiptDate}
              {fields.method}
              {fields.amount}
              {fields.cashAccountId}
              {fields.withholdingTaxAmount}
              {fields.chequeNo}
              {fields.chequeDate}
              {fields.reference}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("clientReceipts.allocations.title")}
                defaultOpen
                grid={false}
                invalid={allocatedTotal(drafts) > available + 0.005}
              >
                {loadingAllocations ? (
                  <p className="text-sm text-muted-foreground">
                    {t("common.status.loading")}
                  </p>
                ) : (
                  <ReceiptAllocationsInput
                    store={store}
                    companyId={companyId}
                    currency={form.watch("currency") ?? ""}
                    available={available}
                    drafts={drafts}
                    onChange={setDrafts}
                    onClientChange={() => setDrafts({})}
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
