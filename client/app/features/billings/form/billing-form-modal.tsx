import { useEffect, useMemo, useState } from "react";
import {
  createBillingFormSchema,
  updateBillingFormSchema,
  type IClient,
  type IPaginatedResponse,
  type TBillingInvoiceSettings,
  type TCreateBillingLineItemData,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { TTaxLookups } from "~/features/lookups";
import { useMaybeOp, useOp, type MutationOpComponentProps } from "~/ops";
import type { IBillingWithDetails } from "../api";
import {
  LineItemsInput,
  emptyLineItem,
  type LineItemDraft,
} from "./line-items-input";
import {
  AdditionalInformationInput,
  InvoiceSettingsInput,
  toAdditionalInformation,
  type AdditionalInformationDraft,
} from "./invoice-options-input";

/** Picked into the page store from client and lookups. */
const CLIENTS_OP = "listClients";
const TAX_LOOKUPS_OP = "getTaxLookups";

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
  const row = (payload ?? {}) as Partial<IBillingWithDetails> & { id?: string };
  const isEdit = Boolean(row.id);
  // Opened from a business / client detail page: the recipient is already
  // known, so the picker is hidden and `listClients` never runs.
  const lockedRecipient = !isEdit && Boolean(row.recipientUserId);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-billing-form" : "create-billing-form";

  // Recipients and tax-select values come from ops picked into the page
  // store (client's `listClients`, lookups' `getTaxLookups`) — this module
  // never calls those APIs itself.
  // Absent on business / client detail stores, where the recipient is fixed.
  const clientsOp = useMaybeOp(store, CLIENTS_OP);
  const lookupsOp = useOp(store, TAX_LOOKUPS_OP);
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    emptyLineItem(),
  ]);
  // Edited outside SchemaForm: a list and a group of toggles, not flat fields.
  const [additionalInformation, setAdditionalInformation] = useState<
    AdditionalInformationDraft[]
  >([]);
  const [invoiceSettings, setInvoiceSettings] =
    useState<TBillingInvoiceSettings>({});

  useEffect(() => {
    if (!isOpen || isEdit) return;
    if (!lockedRecipient && clientsOp?.kind === "query")
      clientsOp.setParams({ page: 1, limit: 200 });
    if (lookupsOp.kind === "query") lookupsOp.setParams({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isEdit, lockedRecipient]);

  const clients =
    clientsOp?.kind === "query"
      ? ((clientsOp.data as IPaginatedResponse<IClient> | undefined)?.data ?? [])
      : [];
  const taxLookups =
    lookupsOp.kind === "query"
      ? (lookupsOp.data as TTaxLookups | undefined)
      : undefined;
  const hsCodes = taxLookups?.hsCode ?? [];
  const uoms = taxLookups?.uoM ?? [];
  const saleTypes = taxLookups?.saleType ?? [];
  const sros = taxLookups?.sroNo ?? [];
  const itemNos = taxLookups?.itemNo ?? [];
  // Only the create form loads these; edit mode never starts the queries.
  const loading =
    !isEdit &&
    ((!lockedRecipient && clientsOp?.kind === "query" && clientsOp.isPending) ||
      (lookupsOp.kind === "query" && lookupsOp.isPending));
  const loadError =
    !isEdit &&
    ((!lockedRecipient && clientsOp?.kind === "query" && clientsOp.isError) ||
      (lookupsOp.kind === "query" && lookupsOp.isError))
      ? t("billings.create.loadFailed")
      : null;

  useEffect(() => {
    if (!isOpen) return;
    setLineItems([emptyLineItem()]);
    setAdditionalInformation(row.additionalInformation ?? []);
    setInvoiceSettings(row.invoiceSettings ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row.id]);

  const recipientOptions = useMemo(
    () =>
      clients.map((c) => {
        const name = [c.user?.firstName, c.user?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();
        return {
          label: name || c.user?.email || c.id,
          value: c.userId ?? c.id,
        };
      }),
    [clients],
  );

  const lookupOptions = (values: string[]) => [
    { label: t("billings.create.none"), value: "" },
    ...values.map((v) => ({ label: v, value: v })),
  ];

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
            recipientUserId: row.recipientUserId ?? "",
            type: row.type,
            billingCurrency: row.billingCurrency,
            amount: Number(row.amount ?? 0),
            taxRate: Number(row.taxRate ?? 0),
            bedTax: row.bedTax != null ? Number(row.bedTax) : null,
            extraTax: row.extraTax ?? "",
            furtherTax: row.furtherTax ?? "",
            stWithheldAtSource: row.stWithheldAtSource ?? "",
            issueDate: row.issueDate ? new Date(row.issueDate) : undefined,
            dueDate: row.dueDate ? new Date(row.dueDate) : undefined,
            hsCode: "",
            uoM: "",
            saleType: "",
            sroNo: "",
            itemNo: "",
            notes: row.notes ?? "",
          }}
          fieldConfig={
            isEdit || lockedRecipient
              ? { recipientUserId: { hidden: true } }
              : {
                  recipientUserId: {
                    label: t("billings.create.recipient"),
                    options: recipientOptions,
                  },
                  hsCode: { options: lookupOptions(hsCodes) },
                  uoM: { options: lookupOptions(uoms) },
                  saleType: { options: lookupOptions(saleTypes) },
                  sroNo: { options: lookupOptions(sros) },
                  itemNo: { options: lookupOptions(itemNos) },
                }
          }
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={async (values) => {
            const extras = {
              additionalInformation: toAdditionalInformation(
                additionalInformation,
              ),
              invoiceSettings,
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
              }));
            await submit({ ...values, ...extras, lineItems: items });
            close();
          }}
        >
          {({ fields }) => (
            <>
              <div>
                <h3 className="text-sm font-semibold mb-3 sm:col-span-2">
                  {t("billings.create.sections.general")}
                </h3>
              </div>
              <div />
              {fields.title}
              {isEdit || lockedRecipient ? null : fields.recipientUserId}
              {fields.type}
              {fields.billingCurrency}
              {fields.issueDate}
              {fields.dueDate}
              <div className="sm:col-span-2">{fields.description}</div>

              <div className="sm:col-span-2">
                <h3 className="text-sm font-semibold mb-3 mt-2">
                  {t("billings.create.sections.amountAndTax")}
                </h3>
              </div>
              {fields.amount}
              {fields.taxRate}
              {fields.bedTax}
              {fields.extraTax}
              {fields.furtherTax}
              {fields.stWithheldAtSource}

              {isEdit ? null : (
                <>
                  <div className="sm:col-span-2">
                    <h3 className="text-sm font-semibold mb-3 mt-2">
                      {t("billings.create.sections.filingDetails")}
                    </h3>
                  </div>
                  {fields.hsCode}
                  {fields.uoM}
                  {fields.saleType}
                  {fields.sroNo}
                  {fields.itemNo}
                  <div />

                  <div className="sm:col-span-2">
                    <h3 className="text-sm font-semibold mb-3 mt-2">
                      {t("billings.create.sections.lineItems")}
                    </h3>
                    <LineItemsInput items={lineItems} onChange={setLineItems} />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <h3 className="text-sm font-semibold mb-3 mt-2">
                  {t("billings.create.additionalInformation.title")}
                </h3>
                <AdditionalInformationInput
                  entries={additionalInformation}
                  onChange={setAdditionalInformation}
                />
              </div>

              <div className="sm:col-span-2">
                <h3 className="text-sm font-semibold mb-3 mt-2">
                  {t("billings.create.invoiceSettings.title")}
                </h3>
                <InvoiceSettingsInput
                  value={invoiceSettings}
                  onChange={setInvoiceSettings}
                />
              </div>

              <div className="sm:col-span-2">{fields.notes}</div>
            </>
          )}
        </SchemaForm>
      ) : null}
    </Modal>
  );
}
