import { Ban, CircleCheck, Eye, Lock, Pencil } from "lucide-react";
import {
  EPurchaseOrderStatus,
  purchaseOrderListQuerySchema,
  type IPaginatedResponse,
  type IPurchaseOrder,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  Money,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useSupplierOptions } from "~/features/suppliers";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { PurchaseOrderStatusBadge } from "../view/purchase-order-status-badge";

export function PurchaseOrderList({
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
  const { suppliers } = useSupplierOptions(store);
  const viewOp = useOp(store, "getPurchaseOrder");
  const editOp = useOp(store, "updatePurchaseOrder");
  const approveOp = useOp(store, "approvePurchaseOrder");
  const closeOp = useOp(store, "closePurchaseOrder");
  const cancelOp = useOp(store, "cancelPurchaseOrder");
  const remove = useOp(store, "deletePurchaseOrder");

  const page = data as IPaginatedResponse<IPurchaseOrder> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("purchaseOrders.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IPurchaseOrder>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("purchaseOrders.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "orderDate",
        header: t("purchaseOrders.fields.orderDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.orderDate),
      },
      {
        id: "supplier",
        header: t("purchaseOrders.fields.supplier"),
        cell: ({ row }) => row.original.supplier?.name ?? t("common.status.dash"),
      },
      {
        id: "expectedDate",
        header: t("purchaseOrders.fields.expectedDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.expectedDate
            ? formatDate(row.original.expectedDate)
            : t("common.status.dash"),
      },
      {
        id: "total",
        header: t("purchaseOrders.fields.total"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money value={row.original.totalAmount} currency={row.original.currency} />
        ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <PurchaseOrderStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EPurchaseOrderStatus.DRAFT;
          const isApproved = doc.status === EPurchaseOrderStatus.APPROVED;
          const isOpen =
            isApproved || doc.status === EPurchaseOrderStatus.PARTIALLY_RECEIVED;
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
                  {t("purchaseOrders.view.action")}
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
              {isDraft && approveOp.allowed && approveOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={approveOp.isPending}
                  onClick={() =>
                    void approveOp.run({ id: doc.id }).catch(() => {})
                  }
                >
                  <CircleCheck className="size-3.5" />
                  {t("purchaseOrders.approve.action")}
                </Button>
              ) : null}
              {/* Once goods have arrived an order is closed, not cancelled. */}
              {isOpen && closeOp.allowed && closeOp.kind === "mutation" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={closeOp.isPending}
                  onClick={() => void closeOp.run({ id: doc.id }).catch(() => {})}
                >
                  <Lock className="size-3.5" />
                  {t("purchaseOrders.close.action")}
                </Button>
              ) : null}
              {isApproved && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {t("purchaseOrders.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, viewOp, editOp, approveOp, closeOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={purchaseOrderListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "supplierId", "status", "orderDate"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("purchaseOrders.searchPlaceholder"),
          },
          supplierId: {
            label: t("purchaseOrders.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          status: {
            label: t("purchaseOrders.fields.status"),
            options: Object.values(EPurchaseOrderStatus).map((value) => ({
              value,
              label: t(`purchaseOrders.statuses.${value}`),
            })),
          },
          orderDate: { label: t("purchaseOrders.fields.orderDate") },
        }}
      />
      <ListStats store={store} name="listPurchaseOrders" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("purchaseOrders.empty")}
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
