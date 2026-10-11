import {
  createWarehouseSchema,
  updateWarehouseSchema,
  type IWarehouse,
  type TCreateWarehouseData,
  type TUpdateWarehouseData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

const CREATE_COPY = {
  title: "warehouses.create.title",
  description: "warehouses.create.description",
  submit: "warehouses.create.submit",
  submitting: "warehouses.create.submitting",
  failed: "warehouses.create.failed",
} as const;

const EDIT_COPY = {
  title: "warehouses.edit.title",
  description: "warehouses.edit.description",
  submit: "warehouses.edit.submit",
  submitting: "warehouses.edit.submitting",
  failed: "warehouses.edit.failed",
} as const;

export function isWarehouse(value: unknown): value is IWarehouse {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "code" in value &&
      "isDefault" in value,
  );
}

/** Single create/edit warehouse form — edit mode when the op passes a row. */
export function WarehouseFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isWarehouse(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-warehouse-form" : "create-warehouse-form";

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
        schema={isEdit ? updateWarehouseSchema : createWarehouseSchema}
        defaultValues={{
          code: row?.code ?? "",
          name: row?.name ?? "",
          address: row?.address ?? null,
          city: row?.city ?? null,
          isDefault: row?.isDefault ?? false,
          isActive: row?.isActive ?? true,
        }}
        fieldConfig={{
          code: { label: t("warehouses.fields.code") },
          name: { label: t("warehouses.fields.name") },
          address: { label: t("warehouses.fields.address") },
          city: { label: t("warehouses.fields.city") },
          // The default is moved by choosing another one, never switched off.
          isDefault: {
            label: t("warehouses.fields.isDefault"),
            disabled: row?.isDefault === true,
          },
          isActive: {
            label: t("warehouses.fields.isActive"),
            disabled: (values) =>
              row?.isDefault === true || values.isDefault === true,
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          if (row) {
            await submit({ id: row.id, ...values } as TUpdateWarehouseData & {
              id: string;
            });
          } else {
            await submit(values as TCreateWarehouseData);
          }
          close();
        }}
      >
        {({ fields }) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.code}
              {fields.name}
            </div>
            {fields.address}
            {fields.city}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.isDefault}
              {fields.isActive}
            </div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
