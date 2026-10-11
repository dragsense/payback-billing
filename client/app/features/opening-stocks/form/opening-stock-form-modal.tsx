import { useEffect, useState } from "react";
import {
  createOpeningStockSchema,
  type IOpeningStock,
  type TCreateOpeningStockData,
  type TUpdateOpeningStockData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useProductOptions } from "~/features/products";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import {
  OpeningStockItemsInput,
  toItemDraft,
  toItemsPayload,
  type OpeningStockItemDraft,
} from "./opening-stock-items-input";

const CREATE_COPY = {
  title: "openingStocks.create.title",
  description: "openingStocks.create.description",
  submit: "openingStocks.create.submit",
  submitting: "openingStocks.create.submitting",
  failed: "openingStocks.create.failed",
} as const;

const EDIT_COPY = {
  title: "openingStocks.edit.title",
  description: "openingStocks.edit.description",
  submit: "openingStocks.edit.submit",
  submitting: "openingStocks.edit.submitting",
  failed: "openingStocks.edit.failed",
} as const;

/** The header fields — the items are a list, kept beside the form. */
const headerSchema = createOpeningStockSchema.omit({ items: true });

export function isOpeningStock(value: unknown): value is IOpeningStock {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "warehouseId" in value,
  );
}

/** Single create/edit form — edit mode when the op passes a draft document. */
export function OpeningStockFormModal({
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
  const detail = useOp(store, "getOpeningStock");
  const row = isOpeningStock(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-opening-stock-form" : "create-opening-stock-form";

  const loaded =
    detail.kind === "query" && isOpeningStock(detail.data) ? detail.data : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingItems = isEdit && !saved;

  const [items, setItems] = useState<OpeningStockItemDraft[]>([]);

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
          documentDate: row?.documentDate
            ? new Date(row.documentDate)
            : new Date(),
          warehouseId: row?.warehouseId ?? null,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          documentDate: {
            label: t("openingStocks.fields.documentDate"),
            maxDate: new Date(),
          },
          warehouseId: {
            label: t("openingStocks.fields.warehouse"),
            type: "select",
            placeholder: t("openingStocks.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          notes: { label: t("openingStocks.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = { ...values, items: payloadItems };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateOpeningStockData & {
              id: string;
            });
          } else {
            await submit(body as TCreateOpeningStockData);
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
              {fields.documentDate}
              {fields.warehouseId}
              <div className="sm:col-span-2">{fields.notes}</div>

              <FormSection
                title={t("openingStocks.fields.items")}
                defaultOpen
                grid={false}
                badge={items.length || undefined}
              >
                {loadingItems ? (
                  <p className="text-sm text-muted-foreground">
                    {t("openingStocks.items.loading")}
                  </p>
                ) : (
                  <OpeningStockItemsInput
                    items={items}
                    onChange={setItems}
                    products={products}
                    onProductSearch={search}
                    locations={(warehouse?.locations ?? []).filter(
                      (location) => location.isActive,
                    )}
                    settings={settings}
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
