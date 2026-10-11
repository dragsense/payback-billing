import { useEffect, useState } from "react";
import {
  EStockAdjustmentReason,
  createStockAdjustmentSchema,
  type IStockAdjustment,
  type TCreateStockAdjustmentData,
  type TStockAdjustmentItemInput,
  type TUpdateStockAdjustmentData,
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
  title: "stockAdjustments.create.title",
  description: "stockAdjustments.create.description",
  submit: "stockAdjustments.create.submit",
  submitting: "stockAdjustments.create.submitting",
  failed: "stockAdjustments.create.failed",
} as const;

const EDIT_COPY = {
  title: "stockAdjustments.edit.title",
  description: "stockAdjustments.edit.description",
  submit: "stockAdjustments.edit.submit",
  submitting: "stockAdjustments.edit.submitting",
  failed: "stockAdjustments.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createStockAdjustmentSchema.omit({ items: true });

const LINE_FIELDS = { signed: true, unitCost: true, rack: true };

/** A count's differences are raised by the count, never typed in by hand. */
const MANUAL_REASONS = Object.values(EStockAdjustmentReason).filter(
  (reason) => reason !== EStockAdjustmentReason.COUNT_DIFFERENCE,
);

export function isStockAdjustment(value: unknown): value is IStockAdjustment {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "adjustmentDate" in value,
  );
}

const toItemsPayload = (
  items: ProductLineDraft[],
): TStockAdjustmentItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => {
      const quantityChange = Number(item.quantity || 0);
      return {
        productId: item.productId,
        locationId: item.locationId || null,
        quantityChange,
        // A cost only means something for stock coming in; blank is the average.
        unitCost:
          quantityChange > 0 && item.unitCost !== ""
            ? Number(item.unitCost)
            : null,
      };
    });

/** Single create/edit form — edit mode when the op passes a draft adjustment. */
export function StockAdjustmentFormModal({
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
  const detail = useOp(store, "getStockAdjustment");
  const row = isStockAdjustment(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit
    ? "edit-stock-adjustment-form"
    : "create-stock-adjustment-form";

  const loaded =
    detail.kind === "query" && isStockAdjustment(detail.data)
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
    setItems(
      (saved?.items ?? []).map((item) =>
        toProductLineDraft({ ...item, quantity: item.quantityChange }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const payloadItems = toItemsPayload(items);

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
          adjustmentDate: row?.adjustmentDate
            ? new Date(row.adjustmentDate)
            : new Date(),
          warehouseId: row?.warehouseId ?? null,
          reason: row?.reason ?? EStockAdjustmentReason.DAMAGE,
          notes: row?.notes ?? "",
        }}
        fieldConfig={{
          adjustmentDate: {
            label: t("stockAdjustments.fields.adjustmentDate"),
            maxDate: new Date(),
          },
          warehouseId: {
            label: t("stockAdjustments.fields.warehouse"),
            placeholder: t("stockAdjustments.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          reason: {
            label: t("stockAdjustments.fields.reason"),
            options: MANUAL_REASONS.map((value) => ({
              value,
              label: t(`stockAdjustments.reasons.${value}`),
            })),
          },
          notes: {
            label: t("stockAdjustments.fields.notes"),
            placeholder: t("stockAdjustments.fields.notesPlaceholder"),
          },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = { ...values, items: payloadItems };
          if (row) {
            await submit({
              id: row.id,
              ...body,
            } as TUpdateStockAdjustmentData & { id: string });
          } else {
            await submit(body as TCreateStockAdjustmentData);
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
          return (
            <>
              {fields.adjustmentDate}
              {fields.reason}
              {fields.warehouseId}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("stockAdjustments.fields.items")}
                defaultOpen
                grid={false}
                badge={items.length || undefined}
              >
                {loadingItems ? (
                  <p className="text-sm text-muted-foreground">
                    {t("stockAdjustments.items.loading")}
                  </p>
                ) : (
                  <ProductLinesInput
                    items={items}
                    onChange={setItems}
                    products={products}
                    onProductSearch={search}
                    settings={settings}
                    fields={LINE_FIELDS}
                    locations={(warehouse?.locations ?? []).filter(
                      (location) => location.isActive,
                    )}
                    emptyText={t("stockAdjustments.items.empty")}
                    quantityLabel={t("stockAdjustments.items.quantityChange")}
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
