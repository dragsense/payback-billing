import {
  EProductSerialStatus,
  productSerialListQuerySchema,
  type IPaginatedResponse,
  type IProductSerial,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  ListPagination,
  ListStats,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useProductOptions } from "~/features/products";
import { useDateFormat } from "~/features/settings";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

const VARIANT = {
  [EProductSerialStatus.IN_STOCK]: "success",
  [EProductSerialStatus.SOLD]: "secondary",
  [EProductSerialStatus.RETURNED]: "outline",
  [EProductSerialStatus.DAMAGED]: "destructive",
} as const;

/**
 * Every serial-numbered unit: where it is, the document it came in on and —
 * once sold — the invoice it left on.
 */
export function ProductSerialList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const { products } = useProductOptions(store);
  const { warehouses } = useWarehouseOptions(store);
  const updateOp = useOp(store, "updateProductSerial");

  const page = data as IPaginatedResponse<IProductSerial> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("productSerials.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IProductSerial>[]>(
    () => [
      {
        accessorKey: "serialNo",
        header: t("productSerials.fields.serialNo"),
        meta: { className: "font-mono text-xs font-medium" },
      },
      {
        id: "product",
        header: t("productSerials.fields.product"),
        cell: ({ row }) => row.original.product?.name ?? t("common.status.dash"),
      },
      {
        id: "warehouse",
        header: t("productSerials.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "received",
        header: t("productSerials.fields.received"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.sourceNo
            ? `${row.original.sourceNo}${
                row.original.receivedAt
                  ? ` · ${formatDate(row.original.receivedAt)}`
                  : ""
              }`
            : t("common.status.dash"),
      },
      {
        id: "sold",
        header: t("productSerials.fields.sold"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.soldAt
            ? `${row.original.billingNo ?? ""}${
                row.original.billingNo ? " · " : ""
              }${formatDate(row.original.soldAt)}`
            : t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <Badge variant={VARIANT[row.original.status]}>
            {t(`productSerials.statuses.${row.original.status}`)}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const unit = row.original;
          if (!updateOp.allowed || updateOp.kind !== "mutation") return null;
          // Only a unit in the building can be marked either way.
          const next =
            unit.status === EProductSerialStatus.IN_STOCK
              ? EProductSerialStatus.DAMAGED
              : unit.status === EProductSerialStatus.DAMAGED
                ? EProductSerialStatus.IN_STOCK
                : null;
          if (!next) return null;
          return (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={updateOp.isPending}
              onClick={() =>
                void updateOp.run({ id: unit.id, status: next }).catch(() => {})
              }
            >
              {next === EProductSerialStatus.DAMAGED
                ? t("productSerials.markDamaged")
                : t("productSerials.markInStock")}
            </Button>
          );
        },
      },
    ],
    [t, formatDate, updateOp],
  );

  return (
    <>
      <ListFilters
        schema={productSerialListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "productId", "warehouseId", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("productSerials.searchPlaceholder"),
          },
          productId: {
            label: t("productSerials.fields.product"),
            options: products.map((product) => ({
              value: product.id,
              label: product.name,
            })),
          },
          warehouseId: {
            label: t("productSerials.fields.warehouse"),
            options: warehouses.map((warehouse) => ({
              value: warehouse.id,
              label: warehouse.name,
            })),
          },
          status: {
            label: t("common.fields.status"),
            options: Object.values(EProductSerialStatus).map((value) => ({
              value,
              label: t(`productSerials.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listProductSerials" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("productSerials.empty")}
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
