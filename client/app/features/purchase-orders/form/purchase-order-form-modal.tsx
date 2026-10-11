import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  createPurchaseOrderSchema,
  type IPurchaseOrder,
  type TCreatePurchaseOrderData,
  type TPurchaseOrderItemInput,
  type TUpdatePurchaseOrderData,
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
import { useSupplierOptions } from "~/features/suppliers";
import { useWarehouseOptions } from "~/features/warehouses";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "~/features/purchases";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

const CREATE_COPY = {
  title: "purchaseOrders.create.title",
  description: "purchaseOrders.create.description",
  submit: "purchaseOrders.create.submit",
  submitting: "purchaseOrders.create.submitting",
  failed: "purchaseOrders.create.failed",
} as const;

const EDIT_COPY = {
  title: "purchaseOrders.edit.title",
  description: "purchaseOrders.edit.description",
  submit: "purchaseOrders.edit.submit",
  submitting: "purchaseOrders.edit.submitting",
  failed: "purchaseOrders.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createPurchaseOrderSchema.omit({ items: true });

const LINE_FIELDS = { unit: true, unitCost: true, discount: true, tax: true };

export function isPurchaseOrder(value: unknown): value is IPurchaseOrder {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "orderDate" in value,
  );
}

const toItemsPayload = (items: ProductLineDraft[]): TPurchaseOrderItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      unit: item.unit || null,
      quantity: Number(item.quantity || 0),
      unitCost: Number(item.unitCost || 0),
      discountPercent: Number(item.discountPercent || 0),
      taxRate: Number(item.taxRate || 0),
    }));

/** Single create/edit form — edit mode when the op passes a draft order. */
export function PurchaseOrderFormModal({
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
  const detail = useOp(store, "getPurchaseOrder");
  const row = isPurchaseOrder(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-purchase-order-form" : "create-purchase-order-form";

  const loaded =
    detail.kind === "query" && isPurchaseOrder(detail.data) ? detail.data : null;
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
  // The order's own supplier stays listed even if it has since been blocked.
  const supplierOptions = [
    ...(row?.supplier && !suppliers.some((s) => s.id === row.supplierId)
      ? [row.supplier]
      : []),
    ...suppliers,
  ].map((supplier) => ({
    value: supplier.id,
    label: `${supplier.name} (${supplier.code})`,
  }));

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
          orderDate: row?.orderDate ? new Date(row.orderDate) : new Date(),
          expectedDate: row?.expectedDate ? new Date(row.expectedDate) : null,
          warehouseId: row?.warehouseId ?? null,
          terms: row?.terms ?? null,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          supplierId: {
            label: t("purchaseOrders.fields.supplier"),
            placeholder: t("purchaseOrders.fields.supplierPlaceholder"),
            options: supplierOptions,
          },
          orderDate: { label: t("purchaseOrders.fields.orderDate") },
          expectedDate: { label: t("purchaseOrders.fields.expectedDate") },
          warehouseId: {
            label: t("purchaseOrders.fields.warehouse"),
            type: "select",
            placeholder: t("purchaseOrders.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          terms: { label: t("purchaseOrders.fields.terms") },
          notes: { label: t("purchaseOrders.fields.notes") },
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
            await submit({ id: row.id, ...body } as TUpdatePurchaseOrderData & {
              id: string;
            });
          } else {
            await submit(body as TCreatePurchaseOrderData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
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
            {fields.orderDate}
            {fields.expectedDate}
            {fields.warehouseId}
            <div className="sm:col-span-2">{fields.terms}</div>
            <div className="sm:col-span-2">{fields.notes}</div>

            <FormSection
              title={t("purchaseOrders.fields.items")}
              defaultOpen
              grid={false}
              badge={items.length || undefined}
            >
              {loadingItems ? (
                <p className="text-sm text-muted-foreground">
                  {t("purchaseOrders.items.loading")}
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
                    emptyText={t("purchaseOrders.items.empty")}
                  />
                  {items.length ? (
                    <p className="mt-3 flex justify-end gap-2 text-sm font-semibold tabular-nums">
                      <span className="text-muted-foreground">
                        {t("purchaseOrders.fields.total")}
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
