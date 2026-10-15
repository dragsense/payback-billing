import {
  createProductSchema,
  updateProductSchema,
  type IProduct,
  type TCreateProductData,
  type TUpdateProductData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { DetailField, Money } from "~/components/layout-ui";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import {
  OpsComponent,
  useMaybeOp,
  type MutationOpComponentProps,
} from "~/ops";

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
  const row = isProduct(payload) ? payload : null;
  const categoryPicker = useMaybeOp(store, "pickProductCategory");
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-product-form" : "create-product-form";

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
          categoryId: row?.categoryId ?? null,
          minSalePrice: row?.minSalePrice ?? null,
          trackInventory: row?.trackInventory ?? true,
          reorderQty: row?.reorderQty ?? null,
          minStock: row?.minStock ?? null,
          maxStock: row?.maxStock ?? null,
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
          categoryId: { label: t("products.fields.category") },
          minSalePrice: { label: t("products.fields.minSalePrice") },
          trackInventory: { label: t("products.fields.trackInventory") },
          reorderQty: { label: t("products.fields.reorderQty") },
          minStock: { label: t("products.fields.minStock") },
          maxStock: { label: t("products.fields.maxStock") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          if (row) {
            await submit({ id: row.id, ...values } as TUpdateProductData & {
              id: string;
            });
          } else {
            await submit(values as TCreateProductData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="grid items-start gap-4 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">{fields.name}</div>
              {fields.sku}
              {categoryPicker ? (
                <OpsComponent
                  store={store}
                  name="pickProductCategory"
                  field={{
                    name: "categoryId",
                    label: t("products.fields.category"),
                    value: form.watch("categoryId") ?? null,
                    selectedOption:
                      row?.productCategory && row.categoryId
                        ? {
                            value: row.categoryId,
                            label: row.productCategory.name,
                          }
                        : undefined,
                    onChange: (value) =>
                      form.setValue(
                        "categoryId",
                        (typeof value === "string" && value ? value : null) as never,
                        { shouldDirty: true },
                      ),
                    error: form.formState.errors.categoryId?.message as
                      | string
                      | undefined,
                  }}
                />
              ) : (
                fields.categoryId
              )}
            </div>
            <div className="sm:col-span-2">{fields.description}</div>
            <div className="grid items-start gap-4 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
              {fields.unit}
              {fields.costPrice}
              {fields.unitPrice}
              {fields.minSalePrice}
            </div>
            <div className="grid items-start gap-4 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
              {fields.reorderLevel}
              {fields.isActive}
            </div>

            {/* Nothing below means anything until inventory is switched on. */}
            {settings.inventoryEnabled ? (
              <FormSection
                title={t("products.sections.stock")}
                defaultOpen
                grid={false}
                form={form}
                names={[
                  "trackInventory",
                  "reorderQty",
                  "minStock",
                  "maxStock",
                ]}
              >
                <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {fields.trackInventory}
                {fields.reorderQty}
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
                </div>
              </FormSection>
            ) : null}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
