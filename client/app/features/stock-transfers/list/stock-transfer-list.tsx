import {
  ArrowLeftRight,
  Ban,
  Eye,
  PackageCheck,
  Pencil,
  Truck,
} from "lucide-react";
import {
  EStockTransferStatus,
  stockTransferListQuerySchema,
  type IPaginatedResponse,
  type IStockTransfer,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { StockTransferStatusBadge } from "../view/stock-transfer-status-badge";

export function StockTransferList({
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
  const viewOp = useOp(store, "getStockTransfer");
  const editOp = useOp(store, "updateStockTransfer");
  const completeOp = useOp(store, "completeStockTransfer");
  const dispatchOp = useOp(store, "dispatchStockTransfer");
  const receiveOp = useOp(store, "receiveStockTransfer");
  const cancelOp = useOp(store, "cancelStockTransfer");
  const remove = useOp(store, "deleteStockTransfer");

  const page = data as IPaginatedResponse<IStockTransfer> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("stockTransfers.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IStockTransfer>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("stockTransfers.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "transferDate",
        header: t("stockTransfers.fields.transferDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.transferDate),
      },
      {
        id: "from",
        header: t("stockTransfers.fields.fromWarehouse"),
        cell: ({ row }) =>
          row.original.fromWarehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "to",
        header: t("stockTransfers.fields.toWarehouse"),
        cell: ({ row }) =>
          row.original.toWarehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <StockTransferStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EStockTransferStatus.DRAFT;
          const inTransit = doc.status === EStockTransferStatus.IN_TRANSIT;
          const isReceived = doc.status === EStockTransferStatus.RECEIVED;
          return (
            <div className="flex justify-end gap-2">
              {viewOp.allowed && viewOp.kind === "query" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => viewOp.open(doc, { id: doc.id })}
                >
                  <Eye className="size-3.5" />
                  {t("stockTransfers.view.action")}
                </Button>
              ) : null}
              {isDraft && editOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => editOp.open(doc)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              {/* A draft either moves in one step, or leaves and waits in transit. */}
              {isDraft && dispatchOp.allowed && dispatchOp.kind === "mutation" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={dispatchOp.isPending}
                  onClick={() =>
                    void dispatchOp.run({ id: doc.id }).catch(() => {})
                  }
                >
                  <Truck className="size-3.5" />
                  {t("stockTransfers.dispatch.action")}
                </Button>
              ) : null}
              {isDraft && completeOp.allowed && completeOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={completeOp.isPending}
                  onClick={() =>
                    void completeOp.run({ id: doc.id }).catch(() => {})
                  }
                >
                  <ArrowLeftRight className="size-3.5" />
                  {t("stockTransfers.complete.action")}
                </Button>
              ) : null}
              {inTransit && receiveOp.allowed && receiveOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={receiveOp.isPending}
                  onClick={() =>
                    void receiveOp.run({ id: doc.id }).catch(() => {})
                  }
                >
                  <PackageCheck className="size-3.5" />
                  {t("stockTransfers.receive.action")}
                </Button>
              ) : null}
              {(inTransit || isReceived) && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {t("stockTransfers.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [
      t,
      formatDate,
      viewOp,
      editOp,
      completeOp,
      dispatchOp,
      receiveOp,
      cancelOp,
      remove,
    ],
  );

  return (
    <>
      <ListFilters
        schema={stockTransferListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("stockTransfers.searchPlaceholder"),
          },
          status: {
            label: t("stockTransfers.fields.status"),
            options: Object.values(EStockTransferStatus).map((value) => ({
              value,
              label: t(`stockTransfers.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listStockTransfers" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("stockTransfers.empty")}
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
