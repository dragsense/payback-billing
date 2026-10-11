import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  createPurchaseSchema,
  type IPurchase,
  type TCreatePurchaseData,
  type TUpdatePurchaseData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useProductOptions } from "~/features/products";
import { useSupplierOptions } from "~/features/suppliers";
import { useWarehouseOptions } from "~/features/warehouses";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "./document-currency-fields";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { PendingReceiptLines } from "./pending-receipt-lines";
import {
  PurchaseItemsInput,
  previewLine,
  toPurchaseItemDraft,
  toPurchaseItemsPayload,
  type PurchaseItemDraft,
} from "./purchase-items-input";

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createPurchaseSchema.omit({ items: true });

export function isPurchase(value: unknown): value is IPurchase {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "receivesStock" in value,
  );
}

/**
 * Single create/edit form — edit mode when the op passes a draft invoice.
 *
 * It is one of two documents depending on the business: a purchase bill
 * (lines are products, and posting receives them) or an invoice against goods
 * receipts (lines come from what was received). A new one follows the
 * "separate goods receipt" switch; an existing one keeps what it was made as.
 */
export function PurchaseFormModal({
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
  // The list's rows carry no items; the edit form reads them from the detail.
  const detail = useOp(store, "getPurchase");
  const row = isPurchase(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const receivesStock = row ? row.receivesStock : !settings.separateGrn;
  const formId = isEdit ? "edit-purchase-form" : "create-purchase-form";

  const loaded =
    detail.kind === "query" && isPurchase(detail.data) ? detail.data : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingItems = isEdit && !saved;

  const [items, setItems] = useState<PurchaseItemDraft[]>([]);

  useEffect(() => {
    if (!isOpen || !row) return;
    if (detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setItems((saved?.items ?? []).map(toPurchaseItemDraft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const title = isEdit
    ? t("purchases.edit.title")
    : receivesStock
      ? t("purchases.create.titleBill")
      : t("purchases.create.title");
  const failed = isEdit
    ? t("purchases.edit.failed")
    : t("purchases.create.failed");
  const payloadItems = toPurchaseItemsPayload(items);
  // The invoice's own supplier stays listed even if it has since been blocked.
  const supplierList = [
    ...(row?.supplier && !suppliers.some((s) => s.id === row.supplierId)
      ? [row.supplier]
      : []),
    ...suppliers,
  ];

  return (
    <Modal
      open={isOpen}
      title={title}
      description={
        isEdit
          ? t("purchases.edit.description")
          : t("purchases.create.description")
      }
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError ? (error instanceof Error ? error.message : failed) : null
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
            {isPending
              ? t("purchases.create.submitting")
              : isEdit
                ? t("purchases.edit.submit")
                : t("purchases.create.submit")}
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
          purchaseDate: row?.purchaseDate
            ? new Date(row.purchaseDate)
            : new Date(),
          supplierInvoiceNo: row?.supplierInvoiceNo ?? null,
          supplierInvoiceDate: row?.supplierInvoiceDate
            ? new Date(row.supplierInvoiceDate)
            : null,
          dueDate: row?.dueDate ? new Date(row.dueDate) : null,
          warehouseId: row?.warehouseId ?? null,
          // Blank on a new invoice: the server picks it from the supplier.
          furtherTaxRate: row ? row.furtherTaxRate : null,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          supplierId: {
            label: t("purchases.fields.supplier"),
            placeholder: t("purchases.fields.supplierPlaceholder"),
            options: supplierList.map((supplier) => ({
              value: supplier.id,
              label: `${supplier.name} (${supplier.code})`,
            })),
          },
          purchaseDate: {
            label: t("purchases.fields.purchaseDate"),
            maxDate: new Date(),
          },
          supplierInvoiceNo: { label: t("purchases.fields.supplierInvoiceNo") },
          supplierInvoiceDate: {
            label: t("purchases.fields.supplierInvoiceDate"),
            maxDate: new Date(),
          },
          dueDate: { label: t("purchases.fields.dueDate") },
          warehouseId: {
            label: t("purchases.fields.warehouse"),
            type: "select",
            placeholder: t("purchases.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // Only a bill has a warehouse, and only when there is a choice.
            hidden: !receivesStock || !settings.multiWarehouse,
          },
          furtherTaxRate: {
            label: t("purchases.fields.furtherTaxRate"),
            placeholder: t("purchases.fields.furtherTaxPlaceholder"),
          },
          notes: { label: t("purchases.fields.notes") },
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
            await submit({ id: row.id, ...body } as TUpdatePurchaseData & {
              id: string;
            });
          } else {
            await submit(body as TCreatePurchaseData);
          }
          close();
        }}
      >
        {({ fields, form }) => {
          const supplierId = form.watch("supplierId") ?? "";
          const supplier = supplierList.find((s) => s.id === supplierId);
          // Every amount on the form is in the currency chosen on it.
          const currency = form.watch("currency");
          const amount = (value: number) => (
            <Money value={value} currency={currency} />
          );
          // Racks belong to a warehouse, so the lines follow the one chosen —
          // or the default one, which is where a blank choice lands.
          const chosen = form.watch("warehouseId");
          const warehouse =
            warehouses.find((candidate) => candidate.id === chosen) ??
            warehouses.find((candidate) => candidate.isDefault);

          // The same sums the server does when it saves — a preview only.
          const given = form.watch("furtherTaxRate");
          const furtherTaxRate =
            given !== null && given !== undefined && String(given) !== ""
              ? Number(given)
              : supplier && !supplier.isSalesTaxRegistered
                ? settings.furtherTaxRate
                : 0;
          const lines = items.map(previewLine);
          const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
          const salesTax = lines.reduce((sum, line) => sum + line.tax, 0);
          const furtherTax = (subtotal * furtherTaxRate) / 100;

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
              {fields.purchaseDate}
              {fields.supplierInvoiceNo}
              {fields.supplierInvoiceDate}
              {fields.dueDate}
              {fields.furtherTaxRate}
              {fields.warehouseId}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("purchases.fields.items")}
                defaultOpen
                grid={false}
                badge={items.length || undefined}
              >
                {loadingItems ? (
                  <p className="text-sm text-muted-foreground">
                    {t("purchases.items.loading")}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {receivesStock ? null : (
                      <PendingReceiptLines
                        store={store}
                        supplierId={supplierId}
                        items={items}
                        onAdd={(item) => setItems([...items, item])}
                        onSupplierChange={() => setItems([])}
                        taxRate={settings.defaultSalesTaxRate}
                      />
                    )}
                    <PurchaseItemsInput
                      items={items}
                      onChange={setItems}
                      receivesStock={receivesStock}
                      products={products}
                      onProductSearch={search}
                      locations={(warehouse?.locations ?? []).filter(
                        (location) => location.isActive,
                      )}
                      settings={settings}
                      currency={currency}
                    />

                    {items.length ? (
                      <dl className="ml-auto grid max-w-xs gap-1 text-sm">
                        {(
                          [
                            ["subtotal", subtotal],
                            ["salesTax", salesTax],
                            ...(furtherTax > 0
                              ? ([["furtherTax", furtherTax]] as const)
                              : []),
                          ] as const
                        ).map(([key, value]) => (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-4"
                          >
                            <dt className="text-muted-foreground">
                              {t(`purchases.totals.${key}`)}
                            </dt>
                            <dd className="tabular-nums">{amount(value)}</dd>
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-4 border-t pt-1 font-semibold">
                          <dt>{t("purchases.totals.total")}</dt>
                          <dd className="tabular-nums">
                            {amount(subtotal + salesTax + furtherTax)}
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                )}
              </FormSection>
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
