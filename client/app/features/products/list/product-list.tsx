import { Pencil, PackagePlus } from "lucide-react";
import {
  productListQuerySchema,
  type IPaginatedResponse,
  type IProduct,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  RestoreRowButton,
  type TableColumnDef,

  Money,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function ProductList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { symbol } = useCurrencyFormat();
  const editOp = useOp(store, "updateProduct");
  const adjustOp = useOp(store, "adjustProductStock");
  const remove = useOp(store, "deleteProduct");
  const restore = useOp(store, "restoreProduct");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<IProduct> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("products.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IProduct>[]>(
    () => [
      {
        accessorKey: "name",
        header: t("common.fields.name"),
        meta: { className: "font-medium" },
      },
      {
        id: "sku",
        header: t("products.fields.sku"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.sku ?? t("common.status.dash"),
      },
      {
        id: "unitPrice",
        header: t("products.fields.unitPrice"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => <Money value={row.original.unitPrice} symbol={symbol} />,
      },
      {
        id: "quantityOnHand",
        header: t("products.fields.quantityOnHand"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => {
          const lowStock =
            row.original.reorderLevel != null &&
            row.original.quantityOnHand <= row.original.reorderLevel;
          return (
            <>
              <span
                className={
                  lowStock ? "font-medium text-destructive" : undefined
                }
              >
                {row.original.quantityOnHand}
                {row.original.unit ? ` ${row.original.unit}` : ""}
              </span>
              {lowStock ? (
                <Badge variant="destructive" className="ml-2">
                  {t("products.lowStock")}
                </Badge>
              ) : null}
            </>
          );
        },
      },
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
            {adjustOp.allowed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => adjustOp.open(row.original)}
              >
                <PackagePlus className="size-3.5" />
                {t("products.adjustStock.action")}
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
            <DeleteRowButton op={remove} id={row.original.id} />
          </div>
          ),
      },
    ],
    [t, symbol, adjustOp, editOp, remove, restore, showDeleted],
  );

  if (editOp.kind !== "mutation" || adjustOp.kind !== "mutation") {
    return null;
  }

  return (
    <>
      <ListFilters
        schema={productListQuerySchema}
        params={params}
        setParams={setParams}
        // Inputs first — search with the price range beside it — then the
        // two switches on the right.
        names={["search", "priceMin", "priceMax", "isActive", "lowStock"]}
        groups={[["priceMin", "priceMax"]]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("products.searchPlaceholder"),
          },
            priceMin: { label: t("products.filters.priceMin") },
          priceMax: { label: t("products.filters.priceMax") },
          isActive: { label: t("products.filters.activeOnly") },
          lowStock: { label: t("products.filters.lowStockOnly") },
        
        }}
      />
      <ListStats store={store} name="listProducts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("products.empty")}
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
