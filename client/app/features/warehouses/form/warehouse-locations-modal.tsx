import {
  createWarehouseLocationSchema,
  type IPaginatedResponse,
  type IWarehouse,
  type TCreateWarehouseLocationData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { DeleteRowButton } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { isWarehouse } from "./warehouse-form-modal";

/**
 * A warehouse's racks: the ones it has, and a row to add another. Opened with
 * the warehouse; the list is read back from the page's own warehouse list, so
 * it is current as soon as a rack is added or removed.
 */
export function WarehouseLocationsModal({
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
  const listOp = useOp(store, "listWarehouses");
  const remove = useOp(store, "deleteWarehouseLocation");
  const opened = isWarehouse(payload) ? payload : null;

  if (!isOpen || !opened) return null;

  const current =
    listOp.kind === "query"
      ? (listOp.data as IPaginatedResponse<IWarehouse> | undefined)?.data.find(
          (row) => row.id === opened.id,
        )
      : undefined;
  const locations = (current ?? opened).locations ?? [];

  return (
    <Modal
      open={isOpen}
      title={t("warehouses.locations.title", { name: opened.name })}
      description={t("warehouses.locations.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("warehouses.locations.failed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        {locations.length ? (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {locations.map((location) => (
              <div
                key={location.id}
                className="flex items-center gap-3 px-4 py-2.5"
              >
                <span className="text-sm font-medium tabular-nums">
                  {location.code}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {location.name ?? ""}
                </span>
                <DeleteRowButton
                  op={remove}
                  id={location.id}
                  vars={{ warehouseId: opened.id }}
                  iconOnly
                  className="size-7 text-muted-foreground hover:text-destructive"
                />
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
            {t("warehouses.locations.empty")}
          </p>
        )}

        <SchemaForm
          // Remount after each add, so the row is blank for the next rack.
          key={`${opened.id}-${locations.length}`}
          schema={createWarehouseLocationSchema}
          defaultValues={{ code: "", name: null, isActive: true }}
          fieldConfig={{
            code: { label: t("warehouses.locations.code") },
            name: { label: t("warehouses.locations.name") },
            isActive: { hidden: true },
          }}
          className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={async (values) => {
            await submit({
              warehouseId: opened.id,
              ...values,
            } as TCreateWarehouseLocationData & { warehouseId: string });
          }}
        >
          {({ fields }) => (
            <>
              {fields.code}
              {fields.name}
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? t("warehouses.locations.adding")
                  : t("warehouses.locations.add")}
              </Button>
            </>
          )}
        </SchemaForm>
      </div>
    </Modal>
  );
}
