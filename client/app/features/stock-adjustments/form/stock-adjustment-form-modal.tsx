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
import {
  ProductLinesInput,
  toProductLineDraft,
  useProductOptions,
  type ProductLineDraft,
} from "~/features/products";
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

const LINE_FIELDS = { signed: true, unitCost: true };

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
          reason: row?.reason ?? EStockAdjustmentReason.DAMAGE,
          notes: row?.notes ?? "",
        }}
        fieldConfig={{
          adjustmentDate: {
            label: t("stockAdjustments.fields.adjustmentDate"),
            maxDate: new Date(),
          },
          reason: {
            label: t("stockAdjustments.fields.reason"),
            options: Object.values(EStockAdjustmentReason).map((value) => ({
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
        {({ fields }) => (
            <>
              {fields.adjustmentDate}
              {fields.reason}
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
                    fields={LINE_FIELDS}
                    emptyText={t("stockAdjustments.items.empty")}
                    quantityLabel={t("stockAdjustments.items.quantityChange")}
                  />
                )}
              </FormSection>
            </>
        )}
      </SchemaForm>
    </Modal>
  );
}
