import {
  EInventoryMovementType,
  inventoryMovementListQuerySchema,
  type IInventoryMovement,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  ListPagination,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { usePlaceFilters } from "./use-place-filters";

/** The stock ledger — read-only, newest first. */
export function StockLedgerList({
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
  const place = usePlaceFilters(store);

  const page = data as IPaginatedResponse<IInventoryMovement> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("stockLedger.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IInventoryMovement>[]>(
    () => [
      {
        id: "date",
        header: t("stockLedger.fields.date"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.occurredAt),
      },
      {
        id: "document",
        header: t("stockLedger.fields.document"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Badge variant="outline">
              {t(`stockLedger.types.${row.original.type}`)}
            </Badge>
            {row.original.documentNo ? (
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {row.original.documentNo}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "product",
        header: t("stockLedger.fields.product"),
        meta: { className: "font-medium" },
        cell: ({ row }) => row.original.product?.name ?? row.original.productId,
      },
      {
        id: "warehouse",
        header: t("stockLedger.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => {
          const { warehouse, location, batch } = row.original;
          // Where exactly, when the business keeps racks or batches.
          const detail = [
            location ? t("stockLedger.rack", { code: location.code }) : null,
            batch ? t("stockLedger.batch", { batchNo: batch.batchNo }) : null,
          ].filter(Boolean);
          return (
            <div className="min-w-0">
              <p className="truncate">
                {warehouse?.name ?? t("common.status.dash")}
              </p>
              {detail.length ? (
                <p className="truncate text-xs">{detail.join(" · ")}</p>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "qtyIn",
        header: t("stockLedger.fields.qtyIn"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => row.original.qtyIn || t("common.status.dash"),
      },
      {
        id: "qtyOut",
        header: t("stockLedger.fields.qtyOut"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => row.original.qtyOut || t("common.status.dash"),
      },
      {
        id: "unitCost",
        header: t("stockLedger.fields.unitCost"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        cell: ({ row }) => formatCurrency(row.original.unitCost),
      },
      {
        id: "value",
        header: t("stockLedger.fields.value"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => formatCurrency(row.original.value),
      },
      {
        id: "balance",
        header: t("stockLedger.fields.balance"),
        meta: { align: "right", className: "tabular-nums font-medium" },
        cell: ({ row }) => row.original.balanceAfter,
      },
    ],
    [t, formatCurrency, formatDate],
  );

  return (
    <>
      <ListFilters
        schema={inventoryMovementListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", ...place.names, "type", "occurredAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("stockLedger.searchPlaceholder"),
          },
          productId: {
            label: t("stockLedger.fields.product"),
            placeholder: t("stockLedger.allProducts"),
            options: place.productOptions,
          },
          warehouseId: {
            label: t("stockLedger.fields.warehouse"),
            placeholder: t("stockLedger.allWarehouses"),
            options: place.warehouseOptions,
          },
          type: {
            label: t("stockLedger.fields.type"),
            options: Object.values(EInventoryMovementType).map((value) => ({
              value,
              label: t(`stockLedger.types.${value}`),
            })),
          },
          occurredAt: { label: t("stockLedger.fields.date") },
        }}
      />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("stockLedger.empty")}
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
