import {
  createProductSchema,
  updateProductSchema,
  type IProduct,
  type TCreateProductData,
  type TUpdateProductData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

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
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isProduct(payload) ? payload : null;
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
        }}
        className="grid gap-4"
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
        {({ fields }) => (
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
            {fields.isActive}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
