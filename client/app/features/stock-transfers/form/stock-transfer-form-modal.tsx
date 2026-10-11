import { useEffect, useState } from "react";
import {
  createStockTransferSchema,
  type IStockTransfer,
  type TCreateStockTransferData,
  type TStockTransferItemInput,
  type TUpdateStockTransferData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import {
  ProductLinesInput,
  toProductLineDraft,
  useProductOptions,
  type ProductLineDraft,
} from "~/features/products";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

const CREATE_COPY = {
  title: "stockTransfers.create.title",
  description: "stockTransfers.create.description",
  submit: "stockTransfers.create.submit",
  submitting: "stockTransfers.create.submitting",
  failed: "stockTransfers.create.failed",
} as const;

const EDIT_COPY = {
  title: "stockTransfers.edit.title",
  description: "stockTransfers.edit.description",
  submit: "stockTransfers.edit.submit",
  submitting: "stockTransfers.edit.submitting",
  failed: "stockTransfers.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createStockTransferSchema.omit({ items: true });

const LINE_FIELDS = { unit: true, rack: true };

export function isStockTransfer(value: unknown): value is IStockTransfer {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "fromWarehouseId" in value,
  );
}

const toItemsPayload = (items: ProductLineDraft[]): TStockTransferItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      unit: item.unit || null,
      quantity: Number(item.quantity || 0),
      toLocationId: item.locationId || null,
    }));

/** Single create/edit form — edit mode when the op passes a draft transfer. */
export function StockTransferFormModal({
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
  const { products, search } = useProductOptions(store);
  // The list's rows carry no items; the edit form reads them from the detail.
  const detail = useOp(store, "getStockTransfer");
  const row = isStockTransfer(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-stock-transfer-form" : "create-stock-transfer-form";

  const loaded =
    detail.kind === "query" && isStockTransfer(detail.data) ? detail.data : null;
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
    setItems(
      (saved?.items ?? []).map((item) =>
        toProductLineDraft({ ...item, locationId: item.toLocationId }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const payloadItems = toItemsPayload(items);
  const warehouseOptions = warehouses.map((candidate) => ({
    value: candidate.id,
    label: candidate.name,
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
          transferDate: row?.transferDate
            ? new Date(row.transferDate)
            : new Date(),
          fromWarehouseId: row?.fromWarehouseId ?? "",
          toWarehouseId: row?.toWarehouseId ?? "",
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          transferDate: {
            label: t("stockTransfers.fields.transferDate"),
            maxDate: new Date(),
          },
          fromWarehouseId: {
            label: t("stockTransfers.fields.fromWarehouse"),
            placeholder: t("stockTransfers.fields.warehousePlaceholder"),
            options: warehouseOptions,
          },
          toWarehouseId: {
            label: t("stockTransfers.fields.toWarehouse"),
            placeholder: t("stockTransfers.fields.warehousePlaceholder"),
            options: warehouseOptions,
          },
          notes: { label: t("stockTransfers.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = { ...values, items: payloadItems };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateStockTransferData & {
              id: string;
            });
          } else {
            await submit(body as TCreateStockTransferData);
          }
          close();
        }}
      >
        {({ fields, form }) => {
          const from = form.watch("fromWarehouseId");
          const to = form.watch("toWarehouseId");
          // A line's rack is one of the destination's.
          const destination = warehouses.find((candidate) => candidate.id === to);
          const same = Boolean(from) && from === to;
          return (
            <>
              {fields.fromWarehouseId}
              {fields.toWarehouseId}
              {same ? (
                <p className="text-sm text-destructive sm:col-span-2">
                  {t("stockTransfers.sameWarehouse")}
                </p>
              ) : null}
              {fields.transferDate}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("stockTransfers.fields.items")}
                defaultOpen
                grid={false}
                badge={items.length || undefined}
              >
                {loadingItems ? (
                  <p className="text-sm text-muted-foreground">
                    {t("stockTransfers.items.loading")}
                  </p>
                ) : (
                  <ProductLinesInput
                    items={items}
                    onChange={setItems}
                    products={products}
                    onProductSearch={search}
                    settings={settings}
                    fields={LINE_FIELDS}
                    locations={(destination?.locations ?? []).filter(
                      (location) => location.isActive,
                    )}
                    emptyText={t("stockTransfers.items.empty")}
                    rackLabel={t("stockTransfers.items.toRack")}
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
