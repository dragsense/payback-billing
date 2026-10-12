import { Ban, CircleCheck, Eye, Pencil, Split } from "lucide-react";
import {
  ESupplierPaymentMethod,
  ESupplierPaymentStatus,
  supplierPaymentListQuerySchema,
  type IPaginatedResponse,
  type ISupplierPayment,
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
import { SupplierPaymentStatusBadge } from "../view/supplier-payment-status-badge";

export function SupplierPaymentList({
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
  const { suppliers, search: searchSuppliers } = useSupplierOptions(store);
  const viewOp = useOp(store, "getSupplierPayment");
  const editOp = useOp(store, "updateSupplierPayment");
  const postOp = useOp(store, "postSupplierPayment");
  const allocateOp = useOp(store, "allocateSupplierPayment");
  const cancelOp = useOp(store, "cancelSupplierPayment");
  const remove = useOp(store, "deleteSupplierPayment");

  const page = data as IPaginatedResponse<ISupplierPayment> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("supplierPayments.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ISupplierPayment>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("supplierPayments.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "paymentDate",
        header: t("supplierPayments.fields.paymentDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.paymentDate),
      },
      {
        id: "supplier",
        header: t("supplierPayments.fields.supplier"),
        cell: ({ row }) => row.original.supplier?.name ?? t("common.status.dash"),
      },
      {
        id: "method",
        header: t("supplierPayments.fields.method"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {t(`supplierPayments.methods.${row.original.method}`)}
            </p>
            {row.original.chequeNo || row.original.reference ? (
              <p className="truncate text-xs">
                {row.original.chequeNo ?? row.original.reference}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "amount",
        header: t("supplierPayments.fields.amount"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => <Money value={row.original.amount} currency={row.original.currency} />,
      },
      {
        id: "advance",
        header: t("supplierPayments.allocations.advance"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        cell: ({ row }) =>
          row.original.unallocatedAmount > 0 ? (
            <Money value={row.original.unallocatedAmount} currency={row.original.currency} />
          ) : (
            t("common.status.dash")
          ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <SupplierPaymentStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === ESupplierPaymentStatus.DRAFT;
          const isPosted = doc.status === ESupplierPaymentStatus.POSTED;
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
                  {t("supplierPayments.view.action")}
                </Button>
              ) : null}
              {/* A draft is edited, posted or deleted; a posted one only cancelled. */}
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
              {isDraft && postOp.allowed && postOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={postOp.isPending}
                  onClick={() => void postOp.run({ id: doc.id }).catch(() => {})}
                >
                  <CircleCheck className="size-3.5" />
                  {t("supplierPayments.post.action")}
                </Button>
              ) : null}
              {/* An advance can be set against invoices that arrived later. */}
              {isPosted && doc.unallocatedAmount > 0 && allocateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => allocateOp.open(doc)}
                >
                  <Split className="size-3.5" />
                  {t("supplierPayments.allocate.action")}
                </Button>
              ) : null}
              {isPosted && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {t("supplierPayments.cancel.action")}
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
      postOp,
      allocateOp,
      cancelOp,
      remove,
    ],
  );

  return (
    <>
      <ListFilters
        schema={supplierPaymentListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "supplierId", "method", "status", "paymentDate"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("supplierPayments.searchPlaceholder"),
          },
          supplierId: {
            // The list may be longer than one page of options.
            onSearch: searchSuppliers,
            label: t("supplierPayments.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          method: {
            label: t("supplierPayments.fields.method"),
            options: Object.values(ESupplierPaymentMethod).map((value) => ({
              value,
              label: t(`supplierPayments.methods.${value}`),
            })),
          },
          status: {
            label: t("supplierPayments.fields.status"),
            options: Object.values(ESupplierPaymentStatus).map((value) => ({
              value,
              label: t(`supplierPayments.statuses.${value}`),
            })),
          },
          paymentDate: { label: t("supplierPayments.fields.paymentDate") },
        }}
      />
      <ListStats store={store} name="listSupplierPayments" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("supplierPayments.empty")}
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
