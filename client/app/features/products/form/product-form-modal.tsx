import { useEffect, useState } from "react";
import {
  createProductSchema,
  EProductTrackingType,
  updateProductSchema,
  type IProduct,
  type TCreateProductData,
  type TUpdateProductData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useCurrencyFormat } from "~/features/settings";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import {
  ProductUnitsInput,
  toUnitsPayload,
  type ProductUnitDraft,
} from "./product-units-input";

const CREATE_COPY = {
  title: "products.create.title",
  description: "products.create.description",
  submit: "products.create.submit",
  submitting: "products.create.submitting",
  failed: "products.create.failed",
} as const;

const EDIT_COPY = {
  title: "products.edit.title",
  description: "products.edit.description",
  submit: "products.edit.submit",
  submitting: "products.edit.submitting",
  failed: "products.edit.failed",
} as const;

export function isProduct(value: unknown): value is IProduct {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "name" in value &&
      "quantityOnHand" in value,
  );
}

/** Single create/edit product form — edit mode when the op passes a row. */
export function ProductFormModal({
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
  const { symbol } = useCurrencyFormat();
  const settings = useInventorySettings();
  const { warehouses } = useWarehouseOptions(store);
  const row = isProduct(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-product-form" : "create-product-form";

  // Edited outside SchemaForm: a list, not a flat field.
  const [units, setUnits] = useState<ProductUnitDraft[]>([]);
  useEffect(() => {
    if (!isOpen) return;
    setUnits(
      (row?.units ?? []).map((unit) => ({
        unit: unit.unit,
        factor: String(unit.factor),
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  if (!isOpen) return null;

  // Only the kinds of tracking the business has switched on are offered —
  // plus whatever the product already has, so an edit never loses it.
  const trackingOptions = Object.values(EProductTrackingType)
    .filter(
      (value) =>
        value === EProductTrackingType.NONE ||
        value === row?.trackingType ||
        (value === EProductTrackingType.BATCH && settings.batchTracking) ||
        (value === EProductTrackingType.SERIAL && settings.serialTracking),
    )
    .map((value) => ({ value, label: t(`products.tracking.${value}`) }));

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={close}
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
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={isEdit ? updateProductSchema : createProductSchema}
        defaultValues={{
          name: row?.name ?? "",
          sku: row?.sku ?? null,
          description: row?.description ?? null,
          unit: row?.unit ?? null,
          costPrice: row?.costPrice ?? 0,
          unitPrice: row?.unitPrice ?? 0,
          reorderLevel: row?.reorderLevel ?? null,
          isActive: row?.isActive ?? true,
          category: row?.category ?? null,
          minSalePrice: row?.minSalePrice ?? null,
          weight: row?.weight ?? null,
          trackInventory: row?.trackInventory ?? true,
          trackingType: row?.trackingType ?? EProductTrackingType.NONE,
          purchaseUnit: row?.purchaseUnit ?? null,
          saleUnit: row?.saleUnit ?? null,
          reorderQty: row?.reorderQty ?? null,
          minStock: row?.minStock ?? null,
          maxStock: row?.maxStock ?? null,
          defaultWarehouseId: row?.defaultWarehouseId ?? null,
        }}
        fieldConfig={{
          name: { label: t("products.fields.name") },
          sku: { label: t("products.fields.sku") },
          description: { label: t("products.fields.description") },
          unit: { label: t("products.fields.unit") },
          reorderLevel: { label: t("products.fields.reorderLevel") },
          costPrice: { label: t("products.fields.costPrice") },
          unitPrice: { label: t("products.fields.unitPrice") },
          isActive: { label: t("products.fields.isActive") },
          category: { label: t("products.fields.category") },
          minSalePrice: { label: t("products.fields.minSalePrice") },
          weight: { label: t("products.fields.weight") },
          trackInventory: { label: t("products.fields.trackInventory") },
          trackingType: {
            label: t("products.fields.trackingType"),
            type: "select",
            options: trackingOptions,
            disabled: (values) => values.trackInventory === false,
          },
          purchaseUnit: { label: t("products.fields.purchaseUnit") },
          saleUnit: { label: t("products.fields.saleUnit") },
          reorderQty: { label: t("products.fields.reorderQty") },
          minStock: { label: t("products.fields.minStock") },
          maxStock: { label: t("products.fields.maxStock") },
          defaultWarehouseId: {
            label: t("products.fields.defaultWarehouse"),
            type: "select",
            options: warehouses.map((warehouse) => ({
              value: warehouse.id,
              label: warehouse.name,
            })),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          const body = {
            ...values,
            // Left out while multiple units are off, so saving the form never
            // wipes conversions it did not show.
            ...(settings.multiUnit ? { units: toUnitsPayload(units) } : {}),
          };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateProductData & {
              id: string;
            });
          } else {
            await submit(body as TCreateProductData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.name}
              {fields.sku}
            </div>
            {fields.description}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.unit}
              {fields.reorderLevel}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.costPrice}
              {fields.unitPrice}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.category}
              {fields.minSalePrice}
              {fields.weight}
            </div>
            {fields.isActive}

            {/* Nothing below means anything until inventory is switched on. */}
            {settings.inventoryEnabled ? (
              <FormSection
                title={t("products.sections.stock")}
                form={form}
                names={[
                  "trackInventory",
                  "trackingType",
                  "reorderQty",
                  "minStock",
                  "maxStock",
                  "defaultWarehouseId",
                ]}
              >
                {fields.trackInventory}
                {fields.trackingType}
                {fields.reorderQty}
                {settings.multiWarehouse ? fields.defaultWarehouseId : null}
                {fields.minStock}
                {fields.maxStock}
                {row ? (
                  <>
                    <DetailField
                      label={t("products.fields.averageCost")}
                      value={<Money value={row.averageCost} symbol={symbol} />}
                    />
                    <DetailField
                      label={t("products.fields.lastPurchaseRate")}
                      value={
                        row.lastPurchaseRate != null
                          ? <Money value={row.lastPurchaseRate} symbol={symbol} />
                          : t("common.status.dash")
                      }
                    />
                  </>
                ) : null}
              </FormSection>
            ) : null}

            {settings.inventoryEnabled && settings.multiUnit ? (
              <FormSection
                title={t("products.sections.units")}
                form={form}
                names={["purchaseUnit", "saleUnit"]}
                grid={false}
              >
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fields.purchaseUnit}
                    {fields.saleUnit}
                  </div>
                  <ProductUnitsInput
                    rows={units}
                    onChange={setUnits}
                    baseUnit={
                      form.watch("unit") || t("products.units.baseUnitFallback")
                    }
                  />
                </div>
              </FormSection>
            ) : null}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
