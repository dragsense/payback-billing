import {
  stockBalanceListQuerySchema,
  type IPaginatedResponse,
  type IStockBalance,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  ListPagination,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { useInventorySettings } from "~/features/inventory-settings";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { usePlaceFilters } from "./use-place-filters";

const isExpired = (expiryDate: string | null | undefined) =>
  Boolean(expiryDate && expiryDate < new Date().toISOString().slice(0, 10));

/** Stock in hand — one row per product, warehouse, rack and batch. */
export function StockBalanceList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatCurrency } = useCurrencyFormat();
  const { formatDate } = useDateFormat();
  const settings = useInventorySettings();
  const place = usePlaceFilters(store);

  const page = data as IPaginatedResponse<IStockBalance> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("stockInHand.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IStockBalance>[]>(
    () => [
      {
        id: "product",
        header: t("stockInHand.fields.product"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {row.original.product?.name ?? row.original.productId}
            </p>
            {row.original.product?.sku ? (
              <p className="truncate text-xs font-normal text-muted-foreground">
                {row.original.product.sku}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "warehouse",
        header: t("stockInHand.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      // Rack and batch only where the business keeps them.
      ...(settings.binLocations
        ? [
            {
              id: "rack",
              header: t("stockInHand.fields.rack"),
              meta: { className: "text-muted-foreground" },
              cell: ({ row }) =>
                row.original.location?.code ?? t("common.status.dash"),
            } satisfies TableColumnDef<IStockBalance>,
          ]
        : []),
      ...(settings.batchTracking
        ? [
            {
              id: "batch",
              header: t("stockInHand.fields.batch"),
              meta: { className: "text-muted-foreground" },
              cell: ({ row }) =>
                row.original.batch?.batchNo ?? t("common.status.dash"),
            } satisfies TableColumnDef<IStockBalance>,
            {
              id: "expiry",
              header: t("stockInHand.fields.expiry"),
              meta: { className: "text-muted-foreground" },
              cell: ({ row }) => {
                const expiryDate = row.original.batch?.expiryDate;
                if (!expiryDate) return t("common.status.dash");
                return (
                  <>
                    {formatDate(expiryDate)}
                    {isExpired(expiryDate) ? (
                      <Badge variant="destructive" className="ml-2">
                        {t("stockInHand.expired")}
                      </Badge>
                    ) : null}
                  </>
                );
              },
            } satisfies TableColumnDef<IStockBalance>,
          ]
        : []),
      {
        id: "quantity",
        header: t("stockInHand.fields.quantity"),
        meta: { align: "right", className: "tabular-nums font-medium" },
        cell: ({ row }) => (
          <span
            className={row.original.quantity < 0 ? "text-destructive" : undefined}
          >
            {row.original.quantity}
            {row.original.product?.unit ? ` ${row.original.product.unit}` : ""}
          </span>
        ),
      },
      {
        id: "value",
        header: t("stockInHand.fields.value"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        // A preview at the product's average cost; the valuation report in a
        // later phase is the figure to rely on.
        cell: ({ row }) =>
          formatCurrency(
            row.original.quantity * (row.original.product?.averageCost ?? 0),
          ),
      },
    ],
    [t, formatCurrency, formatDate, settings.binLocations, settings.batchTracking],
  );

  return (
    <>
      <ListFilters
        schema={stockBalanceListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", ...place.names, "inStockOnly"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("stockInHand.searchPlaceholder"),
          },
          productId: {
            label: t("stockInHand.fields.product"),
            placeholder: t("stockLedger.allProducts"),
            options: place.productOptions,
          },
          warehouseId: {
            label: t("stockInHand.fields.warehouse"),
            placeholder: t("stockLedger.allWarehouses"),
            options: place.warehouseOptions,
          },
          inStockOnly: { label: t("stockInHand.inStockOnly") },
        }}
      />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("stockInHand.empty")}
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
