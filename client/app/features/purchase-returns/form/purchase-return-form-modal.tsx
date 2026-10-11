import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  createPurchaseReturnSchema,
  type IOutstandingPurchase,
  type IPurchaseReturn,
  type TCreatePurchaseReturnData,
  type TPurchaseReturnItemInput,
  type TUpdatePurchaseReturnData,
} from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import {
  ProductLinesInput,
  productLineAmount,
  toProductLineDraft,
  useProductOptions,
  type ProductLineDraft,
} from "~/features/products";
import { OUTSTANDING_PURCHASES_OP } from "~/features/purchases/ops/bundles";
import { useSupplierOptions } from "~/features/suppliers";
import { useWarehouseOptions } from "~/features/warehouses";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "~/features/purchases";
import { useI18n } from "~/hooks";
import {
  useMaybeOp,
  useOp,
  type MutationOpComponentProps,
  type OpsStore,
} from "~/ops";

const CREATE_COPY = {
  title: "purchaseReturns.create.title",
  description: "purchaseReturns.create.description",
  submit: "purchaseReturns.create.submit",
  submitting: "purchaseReturns.create.submitting",
  failed: "purchaseReturns.create.failed",
} as const;

const EDIT_COPY = {
  title: "purchaseReturns.edit.title",
  description: "purchaseReturns.edit.description",
  submit: "purchaseReturns.edit.submit",
  submitting: "purchaseReturns.edit.submitting",
  failed: "purchaseReturns.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createPurchaseReturnSchema.omit({ items: true });

const LINE_FIELDS = { unit: true, unitCost: true, tax: true };

export function isPurchaseReturn(value: unknown): value is IPurchaseReturn {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "returnDate" in value,
  );
}

const toItemsPayload = (
  items: ProductLineDraft[],
): TPurchaseReturnItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      unit: item.unit || null,
      quantity: Number(item.quantity || 0),
      unitCost: Number(item.unitCost || 0),
      taxRate: Number(item.taxRate || 0),
    }));

/**
 * Keeps the page's "unpaid invoices" op on whichever supplier and currency
 * the form has chosen, so the invoice picker lists those.
 */
function SupplierInvoices({
  store,
  supplierId,
  currency,
}: {
  store: OpsStore;
  supplierId: string;
  /** A credit comes off an invoice in the same currency. */
  currency: string;
}) {
  const op = useMaybeOp(store, OUTSTANDING_PURCHASES_OP);
  useEffect(() => {
    if (op?.kind === "query") op.setParams({ supplierId, currency });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId, currency]);
  return null;
}

/** Single create/edit form — edit mode when the op passes a draft return. */
export function PurchaseReturnFormModal({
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
  const settings = useInventorySettings();
  const { warehouses } = useWarehouseOptions(store);
  const { suppliers } = useSupplierOptions(store);
  const { products, search } = useProductOptions(store);
  const invoicesOp = useMaybeOp(store, OUTSTANDING_PURCHASES_OP);
  // The list's rows carry no items; the edit form reads them from the detail.
  const detail = useOp(store, "getPurchaseReturn");
  const row = isPurchaseReturn(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit
    ? "edit-purchase-return-form"
    : "create-purchase-return-form";

  const loaded =
    detail.kind === "query" && isPurchaseReturn(detail.data)
      ? detail.data
      : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingItems = isEdit && !saved;

  const [items, setItems] = useState<ProductLineDraft[]>([]);

  useEffect(() => {
    if (!isOpen || !row) return;
    if (detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setItems((saved?.items ?? []).map(toProductLineDraft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const payloadItems = toItemsPayload(items);
  const total = items.reduce((sum, item) => sum + productLineAmount(item), 0);
  const supplierOptions = [
    ...(row?.supplier && !suppliers.some((s) => s.id === row.supplierId)
      ? [row.supplier]
      : []),
    ...suppliers,
  ].map((supplier) => ({
    value: supplier.id,
    label: `${supplier.name} (${supplier.code})`,
  }));
  const invoices =
    invoicesOp?.kind === "query" && invoicesOp.allowed
      ? ((invoicesOp.data as IOutstandingPurchase[] | undefined) ?? [])
      : [];
  const invoiceOptions = [
    // The return's own invoice stays listed once it is fully settled.
    ...(saved?.purchase && !invoices.some((p) => p.id === saved.purchase?.id)
      ? [
          {
            value: saved.purchase.id,
            label: saved.purchase.supplierInvoiceNo
              ? `${saved.purchase.documentNo} · ${saved.purchase.supplierInvoiceNo}`
              : saved.purchase.documentNo,
          },
        ]
      : []),
    ...invoices.map((invoice) => ({
      value: invoice.id,
      label: invoice.supplierInvoiceNo
        ? `${invoice.documentNo} · ${invoice.supplierInvoiceNo}`
        : invoice.documentNo,
    })),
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
            disabled={isPending || loadingItems || payloadItems.length === 0}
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
          returnDate: row?.returnDate ? new Date(row.returnDate) : new Date(),
          purchaseId: row?.purchaseId ?? null,
          warehouseId: row?.warehouseId ?? null,
          reason: row?.reason ?? "",
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          supplierId: {
            label: t("purchaseReturns.fields.supplier"),
            placeholder: t("purchaseReturns.fields.supplierPlaceholder"),
            options: supplierOptions,
          },
          returnDate: {
            label: t("purchaseReturns.fields.returnDate"),
            maxDate: new Date(),
          },
          purchaseId: {
            label: t("purchaseReturns.fields.purchase"),
            placeholder: t("purchaseReturns.fields.purchasePlaceholder"),
            options: invoiceOptions,
          },
          warehouseId: {
            label: t("purchaseReturns.fields.warehouse"),
            type: "select",
            placeholder: t("purchaseReturns.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          reason: { label: t("purchaseReturns.fields.reason") },
          notes: { label: t("purchaseReturns.fields.notes") },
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
            items: payloadItems,
          };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdatePurchaseReturnData & {
              id: string;
            });
          } else {
            await submit(body as TCreatePurchaseReturnData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <SupplierInvoices
              store={store}
              supplierId={form.watch("supplierId") ?? ""}
              currency={form.watch("currency") ?? ""}
            />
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
            {fields.returnDate}
            <div className="space-y-1.5">
              {fields.purchaseId}
              <p className="text-xs text-muted-foreground">
                {t("purchaseReturns.fields.purchaseHint")}
              </p>
            </div>
            {fields.warehouseId}
            <div className="sm:col-span-2">{fields.reason}</div>
            <div className="sm:col-span-2">{fields.notes}</div>

            <FormSection
              title={t("purchaseReturns.fields.items")}
              defaultOpen
              grid={false}
              badge={items.length || undefined}
            >
              {loadingItems ? (
                <p className="text-sm text-muted-foreground">
                  {t("purchaseReturns.items.loading")}
                </p>
              ) : (
                <>
                  <ProductLinesInput
                    items={items}
                    onChange={setItems}
                    products={products}
                    onProductSearch={search}
                    settings={settings}
                    fields={LINE_FIELDS}
                    purchaseDefaults
                    defaultTaxRate={settings.defaultSalesTaxRate}
                    currency={form.watch("currency")}
                    emptyText={t("purchaseReturns.items.empty")}
                  />
                  {items.length ? (
                    <p className="mt-3 flex justify-end gap-2 text-sm font-semibold tabular-nums">
                      <span className="text-muted-foreground">
                        {t("purchaseReturns.fields.total")}
                      </span>
                      <Money value={total} currency={form.watch("currency")} />
                    </p>
                  ) : null}
                </>
              )}
            </FormSection>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
