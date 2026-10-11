import { useEffect, useState } from "react";
import {
  createGoodsReceiptSchema,
  type IGoodsReceipt,
  type TCreateGoodsReceiptData,
  type TUpdateGoodsReceiptData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useProductOptions } from "~/features/products";
import { useSupplierOptions } from "~/features/suppliers";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { PendingOrderLines } from "./pending-order-lines";
import {
  GoodsReceiptItemsInput,
  toItemDraft,
  toItemsPayload,
  type GoodsReceiptItemDraft,
} from "./goods-receipt-items-input";

const CREATE_COPY = {
  title: "goodsReceipts.create.title",
  description: "goodsReceipts.create.description",
  submit: "goodsReceipts.create.submit",
  submitting: "goodsReceipts.create.submitting",
  failed: "goodsReceipts.create.failed",
} as const;

const EDIT_COPY = {
  title: "goodsReceipts.edit.title",
  description: "goodsReceipts.edit.description",
  submit: "goodsReceipts.edit.submit",
  submitting: "goodsReceipts.edit.submitting",
  failed: "goodsReceipts.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createGoodsReceiptSchema.omit({ items: true });

export function isGoodsReceipt(value: unknown): value is IGoodsReceipt {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "supplierChallanNo" in value,
  );
}

/** Single create/edit form — edit mode when the op passes a draft receipt. */
export function GoodsReceiptFormModal({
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
  const detail = useOp(store, "getGoodsReceipt");
  const row = isGoodsReceipt(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-goods-receipt-form" : "create-goods-receipt-form";

  const loaded =
    detail.kind === "query" && isGoodsReceipt(detail.data) ? detail.data : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingItems = isEdit && !saved;

  const [items, setItems] = useState<GoodsReceiptItemDraft[]>([]);

  useEffect(() => {
    if (!isOpen || !row) return;
    if (detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setItems((saved?.items ?? []).map(toItemDraft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const payloadItems = toItemsPayload(items);
  // The receipt's own supplier stays listed even if it has since been blocked.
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
          documentDate: row?.documentDate
            ? new Date(row.documentDate)
            : new Date(),
          warehouseId: row?.warehouseId ?? null,
          supplierChallanNo: row?.supplierChallanNo ?? null,
          receivedBy: row?.receivedBy ?? null,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          supplierId: {
            label: t("goodsReceipts.fields.supplier"),
            placeholder: t("goodsReceipts.fields.supplierPlaceholder"),
            options: supplierOptions,
          },
          documentDate: {
            label: t("goodsReceipts.fields.documentDate"),
            maxDate: new Date(),
          },
          warehouseId: {
            label: t("goodsReceipts.fields.warehouse"),
            type: "select",
            placeholder: t("goodsReceipts.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          supplierChallanNo: {
            label: t("goodsReceipts.fields.supplierChallanNo"),
          },
          receivedBy: { label: t("goodsReceipts.fields.receivedBy") },
          notes: { label: t("goodsReceipts.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = { ...values, items: payloadItems };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateGoodsReceiptData & {
              id: string;
            });
          } else {
            await submit(body as TCreateGoodsReceiptData);
          }
          close();
        }}
      >
        {({ fields, form }) => {
          // Racks belong to a warehouse, so the lines follow the one chosen —
          // or the default one, which is where a blank choice lands.
          const chosen = form.watch("warehouseId");
          const warehouse =
            warehouses.find((candidate) => candidate.id === chosen) ??
            warehouses.find((candidate) => candidate.isDefault);
          const supplierId = form.watch("supplierId") ?? "";
          return (
            <>
              {fields.supplierId}
              {fields.documentDate}
              {fields.supplierChallanNo}
              {fields.receivedBy}
              {fields.warehouseId}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("goodsReceipts.fields.items")}
                defaultOpen
                grid={false}
                badge={items.length || undefined}
              >
                {loadingItems ? (
                  <p className="text-sm text-muted-foreground">
                    {t("goodsReceipts.items.loading")}
                  </p>
                ) : (
                  <div className="space-y-4">
                    <PendingOrderLines
                      store={store}
                      supplierId={supplierId}
                      items={items}
                      onAdd={(item) => setItems((current) => [...current, item])}
                      // Another supplier's order lines are not this receipt's.
                      onSupplierChange={() =>
                        setItems((current) =>
                          current.filter((item) => !item.purchaseOrderItemId),
                        )
                      }
                      required={settings.poRequired}
                    />
                    <GoodsReceiptItemsInput
                      items={items}
                      onChange={setItems}
                      products={products}
                      onProductSearch={search}
                      locations={(warehouse?.locations ?? []).filter(
                        (location) => location.isActive,
                      )}
                      settings={settings}
                    />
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
