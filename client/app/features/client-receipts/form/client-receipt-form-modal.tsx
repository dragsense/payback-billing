import { useEffect, useMemo, useState } from "react";
import { XIcon } from "lucide-react";
import {
  BASE_CURRENCY,
  EPaymentMethod,
  createClientReceiptSchema,
  type IBilling,
  type IClientReceipt,
  type TCreateClientReceiptData,
  type TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { celebrate } from "~/components/layout-ui/celebration";
import { notify } from "~/components/layout-ui/toast";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FileUpload, FormSection, SchemaForm } from "~/components/form-ui";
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
import { allocatedTotal, type TAllocationDrafts } from "~/lib/allocation-drafts";
import { useMaybeOp, useOp, type MutationOpComponentProps } from "~/ops";
import { ClientAdvancesNotice } from "../view/client-advances-notice";
import {
  ReceiptAllocationsInput,
  toAllocationsPayload,
  type InvoiceInfo,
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

const BILLING_PAYMENT_COPY = {
  title: "billings.pay.title",
  description: "billings.pay.description",
  submit: "billings.pay.submit",
  submitting: "billings.pay.submitting",
  failed: "billings.pay.failed",
} as const;

/** The header fields — the allocations are a list, kept beside the form. */
const headerSchema = createClientReceiptSchema.omit({ allocations: true });
const MAX_DOCUMENTS = 10;
type UploadedDoc = { id: string; url: string; originalName?: string };

export function isClientReceipt(value: unknown): value is IClientReceipt {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "unallocatedAmount" in value,
  );
}

function isBilling(value: unknown): value is IBilling {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "billingCurrency" in value &&
      "paidAmount" in value,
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
  const upload = useOp(store, "uploadFile");
  const clients = useClientOptions(store);
  const cash = useCashAccountOptions(store);
  // The list's rows carry no allocations; the edit form reads them from the detail.
  const detail = useMaybeOp(store, "getClientReceipt");
  const row = isClientReceipt(payload) ? payload : null;
  const billingTarget = !row && isBilling(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(
    row ??
      (billingTarget
        ? {
            currency: billingTarget.billingCurrency,
            conversionRate: billingTarget.conversionRate ?? null,
          }
        : null),
  );
  const isEdit = Boolean(row);
  const copy = isEdit
    ? EDIT_COPY
    : billingTarget
      ? BILLING_PAYMENT_COPY
      : CREATE_COPY;
  const formId = isEdit
    ? "edit-client-receipt-form"
    : billingTarget
      ? "billing-payment-receipt-form"
      : "create-client-receipt-form";

  const loaded =
    detail?.kind === "query" && isClientReceipt(detail.data)
      ? detail.data
      : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingAllocations = isEdit && !saved;
  // Names the invoices already on the receipt in the picker's selected column.
  const seed = useMemo<InvoiceInfo[]>(
    () =>
      (saved?.allocations ?? []).flatMap((allocation) =>
        allocation.billing
          ? [
              {
                id: allocation.billingId,
                invoiceRef: allocation.billing.invoiceRef ?? null,
                title: allocation.billing.title,
              },
            ]
          : [],
      ),
    [saved],
  );

  const [drafts, setDrafts] = useState<TAllocationDrafts>({});
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [createdReceiptIds, setCreatedReceiptIds] = useState<
    Record<string, string>
  >({});
  const [postError, setPostError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const createdReceiptId = billingTarget
    ? (createdReceiptIds[billingTarget.id] ?? null)
    : null;
  const postReceipt = useMaybeOp(store, "postBillingReceipt");
  const createReceipt = useMaybeOp(store, "createClientReceipt");
  const cashAccountsOp = useMaybeOp(store, "listCashAccountOptions");
  const lockedAfterCreate = Boolean(createdReceiptId);

  useEffect(() => {
    if (!isOpen) return;
    if (!billingTarget) clients.search("");
    cash.search("");
    if (row && detail?.kind === "query") detail.setParams({ id: row.id });
    setPostError(null);
    setUploadError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, billingTarget?.id]);

  useEffect(() => {
    if (!isOpen) return;
    if (billingTarget && createdReceiptId) return;
    setDocuments(
      (saved?.documents ?? []).map((document) => ({
        id: document.id,
        url: document.url,
        originalName: document.originalName,
      })),
    );
    setDrafts(
      Object.fromEntries(
        (saved?.allocations ?? []).map((allocation) => [
          allocation.billingId,
          String(allocation.amount),
        ]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, billingTarget?.id, saved?.id, createdReceiptId]);

  if (!isOpen) return null;
  if (upload.kind !== "mutation") return null;

  // The receipt's own client stays listed even if the search has moved on.
  const clientCompany = row?.company ?? billingTarget?.company;
  const clientCompanyId = row?.companyId ?? billingTarget?.companyId ?? "";
  const clientOptions = [
    ...(clientCompany &&
    clientCompanyId &&
    !clients.options.some((c) => c.value === clientCompanyId)
      ? [{ value: clientCompanyId, label: clientName(clientCompany) }]
      : []),
    ...clients.options,
  ];
  const canAddDocument =
    documents.length < MAX_DOCUMENTS;
  const onClose = () => {
    if (!createdReceiptId) setDocuments([]);
    close();
  };
  const onFile = async (file: File | null) => {
    if (!file) return;
    setUploadError(null);
    try {
      const result = (await upload.run({
        file,
        folder: "client-receipt-documents",
      })) as UploadedDoc | null;
      if (result) setDocuments((previous) => [...previous, result]);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : t("clientReceipts.fields.uploadFailed"),
      );
    }
  };

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(copy.failed)
          : postError
            ? postError
          : uploadError
            ? uploadError
          : upload.isError
            ? (upload.error?.message ?? t("clientReceipts.fields.uploadFailed"))
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={
              isPending ||
              postReceipt?.kind === "mutation" && postReceipt.isPending ||
              loadingAllocations ||
              upload.isPending
            }
          >
            {isPending ||
            (postReceipt?.kind === "mutation" && postReceipt.isPending)
              ? t(copy.submitting)
              : billingTarget && createdReceiptId
                ? t("billings.pay.retry")
                : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={headerSchema}
        defaultValues={{
          companyId: row?.companyId ?? clientCompanyId,
          currency: money.currency,
          conversionRate: money.conversionRate,
          receiptDate: row?.receiptDate ? new Date(row.receiptDate) : new Date(),
          method: row?.method ?? EPaymentMethod.CASH,
          amount:
            row?.amount ??
            (billingTarget
              ? Math.max(
                  0,
                  Number(billingTarget.amount) -
                    Number(billingTarget.paidAmount ?? 0),
                )
              : 0),
          cashAccountId: row?.cashAccountId ?? "",
          chequeNo: row?.chequeNo ?? null,
          chequeDate: row?.chequeDate ? new Date(row.chequeDate) : null,
          reference: row?.reference ?? null,
          notes: row?.notes ?? null,
          documentIds: [],
        }}
        fieldConfig={{
          currency: {
            label: t("common.fields.currency"),
            disabled: Boolean(billingTarget || lockedAfterCreate),
          },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) =>
              values.currency === BASE_CURRENCY ||
              Boolean(billingTarget || lockedAfterCreate),
            disabled: Boolean(billingTarget || lockedAfterCreate),
          },
          companyId: {
            label: t("clientReceipts.fields.client"),
            placeholder: t("clientReceipts.fields.clientPlaceholder"),
            options: clientOptions,
            onSearch: clients.search,
            hidden: Boolean(billingTarget),
            disabled: lockedAfterCreate,
          },
          receiptDate: {
            label: t("clientReceipts.fields.receiptDate"),
            maxDate: new Date(),
            disabled: lockedAfterCreate,
          },
          method: {
            label: t("clientReceipts.fields.method"),
            options: Object.values(EPaymentMethod).map((value) => ({
              value,
              label: t(`billings.paymentMethods.${value}`),
            })),
            disabled: lockedAfterCreate,
          },
          // Only the accounts kept in the document's own currency.
          cashAccountId: {
            label: t("clientReceipts.fields.cashAccount"),
            placeholder: t("cashAccounts.pickerPlaceholder"),
            options: (values) => cash.forCurrency(values.currency),
            onSearch: cash.search,
            disabled: lockedAfterCreate,
          },
          amount: {
            label: t("clientReceipts.fields.amount"),
            disabled: lockedAfterCreate,
          },
          // A cheque is identified by its number and date; nothing else has one.
          chequeNo: {
            label: t("clientReceipts.fields.chequeNo"),
            hidden: (values) => values.method !== EPaymentMethod.CHECK,
            disabled: lockedAfterCreate,
          },
          chequeDate: {
            label: t("clientReceipts.fields.chequeDate"),
            hidden: (values) => values.method !== EPaymentMethod.CHECK,
            disabled: lockedAfterCreate,
          },
          reference: {
            label: t("clientReceipts.fields.reference"),
            hidden: (values) => values.method === EPaymentMethod.CASH,
            disabled: lockedAfterCreate,
          },
          notes: {
            label: t("clientReceipts.fields.notes"),
            disabled: lockedAfterCreate,
          },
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
            allocations: billingTarget
              ? [{ billingId: billingTarget.id, amount: Number(values.amount) }]
              : toAllocationsPayload(drafts),
            documentIds: documents.map(({ id }) => id),
          };
          if (billingTarget) {
            if (
              !postReceipt ||
              postReceipt.kind !== "mutation" ||
              !postReceipt.allowed
            ) {
              setPostError(t("billings.pay.postNotAllowed"));
              return;
            }

            if (!createReceipt?.allowed) {
              setPostError(t("billings.pay.createNotAllowed"));
              return;
            }
            if (!cashAccountsOp?.allowed) {
              setPostError(t("billings.pay.cashAccountReadNotAllowed"));
              return;
            }

            setPostError(null);
            let receiptId = createdReceiptId;
            if (!receiptId) {
              const result = await submit(body as TCreateClientReceiptData);
              if (
                !result ||
                typeof result !== "object" ||
                !("id" in result) ||
                typeof result.id !== "string"
              ) {
                throw new Error(t("billings.pay.receiptCreateFailed"));
              }
              const newId = result.id;
              receiptId = newId;
              setCreatedReceiptIds((previous) => ({
                ...previous,
                [billingTarget.id]: newId,
              }));
            }
            try {
              await postReceipt.run({ id: receiptId });
            } catch (err) {
              setPostError(
                err instanceof Error
                  ? err.message
                  : t("billings.pay.postFailed"),
              );
              return;
            }

            if (
              Number(billingTarget.paidAmount ?? 0) + Number(values.amount) >=
              Number(billingTarget.amount)
            ) {
              celebrate({
                title: t("billings.celebrate.title"),
                description: billingTarget.title
                  ? t("billings.celebrate.description", {
                      title: billingTarget.title,
                    })
                  : undefined,
              });
            } else {
              notify.success(t("common.toast.paid"));
            }
            setCreatedReceiptIds((previous) => {
              const next = { ...previous };
              delete next[billingTarget.id];
              return next;
            });
            onClose();
            return;
          }
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateClientReceiptData & {
              id: string;
            });
          } else {
            await submit(body as TCreateClientReceiptData);
          }
          onClose();
        }}
      >
        {({ fields, form }) => {
          const companyId = form.watch("companyId") ?? "";
          const available = Number(form.watch("amount") || 0);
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
              {fields.chequeNo}
              {fields.chequeDate}
              {fields.reference}
              <div className="sm:col-span-2">{fields.notes}</div>

              {/* Money the client already left with us comes first: applying
                  it may leave nothing new to take. */}
              {isEdit || lockedAfterCreate ? null : (
                <ClientAdvancesNotice
                  store={store}
                  companyId={companyId}
                  currency={form.watch("currency") ?? ""}
                  onApply={onClose}
                />
              )}

              {billingTarget ? (
                <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-sm sm:col-span-2">
                  {t("billings.pay.appliedToInvoice", {
                    invoice:
                      billingTarget.invoiceRef ?? billingTarget.title,
                  })}
                </div>
              ) : null}

              <div className="grid gap-2 text-sm sm:col-span-2">
                <span className="font-medium">
                  {t("clientReceipts.fields.paymentProof")} (
                  {documents.length}/{MAX_DOCUMENTS})
                </span>
                {documents.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {documents.map((document) => (
                      <div
                        key={document.id}
                        className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs"
                      >
                        <a
                          href={document.url}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          {document.originalName ?? document.id}
                        </a>
                        <button
                          type="button"
                          aria-label={t("clientReceipts.fields.removePaymentProof")}
                          disabled={lockedAfterCreate}
                          onClick={() =>
                            setDocuments((previous) =>
                              previous.filter((item) => item.id !== document.id),
                            )
                          }
                        >
                          <XIcon className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {canAddDocument ? (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {t("clientReceipts.fields.addPaymentProof")}
                    </p>
                    <FileUpload
                      value={null}
                      acceptedTypes={[
                        "image/png",
                        "image/jpeg",
                        "image/webp",
                        "application/pdf",
                      ]}
                      maxSizeInMB={5}
                      disabled={upload.isPending || lockedAfterCreate}
                      onChange={(file) => void onFile(file)}
                    />
                  </>
                ) : null}
              </div>

              {billingTarget ? null : (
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
                      seed={seed}
                      onChange={setDrafts}
                      onClientChange={() => setDrafts({})}
                      // The amount received becomes what is allocated.
                      onRemoveAdvance={(allocated) =>
                        form.setValue("amount", allocated, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                    />
                  )}
                </FormSection>
              )}
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
