import { LayoutGrid, Pencil } from "lucide-react";
import {
  warehouseListQuerySchema,
  type IPaginatedResponse,
  type IWarehouse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function WarehouseList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { binLocations } = useInventorySettings();
  const editOp = useOp(store, "updateWarehouse");
  const racksOp = useOp(store, "createWarehouseLocation");
  const remove = useOp(store, "deleteWarehouse");
  const restore = useOp(store, "restoreWarehouse");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<IWarehouse> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("warehouses.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IWarehouse>[]>(
    () => [
      {
        accessorKey: "code",
        header: t("warehouses.fields.code"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "name",
        header: t("warehouses.fields.name"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <>
            {row.original.name}
            {row.original.isDefault ? (
              <Badge variant="outline" className="ml-2">
                {t("warehouses.default")}
              </Badge>
            ) : null}
          </>
        ),
      },
      {
        id: "city",
        header: t("warehouses.fields.city"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.city ?? t("common.status.dash"),
      },
      ...(binLocations
        ? [
            {
              id: "racks",
              header: t("warehouses.fields.racks"),
              meta: { className: "text-muted-foreground" },
              cell: ({ row }) => row.original.locations?.length ?? 0,
            } satisfies TableColumnDef<IWarehouse>,
          ]
        : []),
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? "success" : "outline"}>
            {row.original.isActive
              ? t("common.status.active")
              : t("common.status.inactive")}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          showDeleted ? (
            <RestoreRowButton op={restore} id={row.original.id} />
          ) : (
            <div className="flex justify-end gap-2">
              {binLocations && racksOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => racksOp.open(row.original)}
                >
                  <LayoutGrid className="size-3.5" />
                  {t("warehouses.racksAction")}
                </Button>
              ) : null}
              {editOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => editOp.open(row.original)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              {/* The default warehouse can't be deleted — the server refuses. */}
              {row.original.isDefault ? null : (
                <DeleteRowButton op={remove} id={row.original.id} />
              )}
            </div>
          ),
      },
    ],
    [t, binLocations, racksOp, editOp, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={warehouseListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "isActive"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("warehouses.searchPlaceholder"),
          },
          isActive: { label: t("warehouses.activeOnly") },
        }}
      />
      <ListStats store={store} name="listWarehouses" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("warehouses.empty")}
      />

      {page ? (
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </>
  );
}
