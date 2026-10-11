import {
  createStockCountSchema,
  type IStockCount,
  type TCreateStockCountData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useInventorySettings } from "~/features/inventory-settings";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

export function isStockCount(value: unknown): value is IStockCount {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "countDate" in value,
  );
}

/**
 * Starts a count. There are no lines to type: the server lists everything
 * the warehouse holds, and the quantities found are entered on the sheet.
 */
export function StockCountFormModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const settings = useInventorySettings();
  const { warehouses } = useWarehouseOptions(store);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("stockCounts.create.title")}
      description={t("stockCounts.create.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockCounts.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="create-stock-count-form" disabled={isPending}>
            {isPending
              ? t("stockCounts.create.submitting")
              : t("stockCounts.create.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        id="create-stock-count-form"
        schema={createStockCountSchema}
        defaultValues={{
          countDate: new Date(),
          warehouseId: null,
          notes: null,
        }}
        fieldConfig={{
          countDate: {
            label: t("stockCounts.fields.countDate"),
            maxDate: new Date(),
          },
          warehouseId: {
            label: t("stockCounts.fields.warehouse"),
            placeholder: t("stockCounts.fields.warehousePlaceholder"),
            options: warehouses.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            })),
            // One warehouse: there is nothing to choose.
            hidden: !settings.multiWarehouse,
          },
          notes: { label: t("stockCounts.fields.notes") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit(values as TCreateStockCountData);
          close();
        }}
      />
    </Modal>
  );
}
