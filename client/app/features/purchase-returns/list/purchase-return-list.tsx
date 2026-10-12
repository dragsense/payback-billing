import { Ban, CircleCheck, Eye, HandCoins, Pencil } from "lucide-react";
import {
  EPurchaseReturnStatus,
  purchaseReturnListQuerySchema,
  type IPaginatedResponse,
  type IPurchaseReturn,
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
import { PurchaseReturnStatusBadge } from "../view/purchase-return-status-badge";

export function PurchaseReturnList({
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
  const viewOp = useOp(store, "getPurchaseReturn");
  const editOp = useOp(store, "updatePurchaseReturn");
  const postOp = useOp(store, "postPurchaseReturn");
  const creditOp = useOp(store, "applyPurchaseReturnCredit");
  const cancelOp = useOp(store, "cancelPurchaseReturn");
  const remove = useOp(store, "deletePurchaseReturn");

  const page = data as IPaginatedResponse<IPurchaseReturn> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("purchaseReturns.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IPurchaseReturn>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("purchaseReturns.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "returnDate",
        header: t("purchaseReturns.fields.returnDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.returnDate),
      },
      {
        id: "supplier",
        header: t("purchaseReturns.fields.supplier"),
        cell: ({ row }) => row.original.supplier?.name ?? t("common.status.dash"),
      },
      {
        id: "reason",
        header: t("purchaseReturns.fields.reason"),
        meta: { className: "max-w-56 truncate text-muted-foreground" },
        cell: ({ row }) => row.original.reason,
      },
      {
        id: "total",
        header: t("purchaseReturns.fields.total"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money value={row.original.totalAmount} currency={row.original.currency} />
        ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <PurchaseReturnStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EPurchaseReturnStatus.DRAFT;
          const isPosted = doc.status === EPurchaseReturnStatus.POSTED;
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
                  {t("purchaseReturns.view.action")}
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
                  {t("purchaseReturns.post.action")}
                </Button>
              ) : null}
              {/* A credit nothing has been set against can go on an invoice. */}
              {isPosted &&
              creditOp.allowed &&
              doc.appliedAmount === 0 &&
              doc.unappliedAmount > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => creditOp.open(doc)}
                >
                  <HandCoins className="size-3.5" />
                  {t("purchaseReturns.applyCredit.action")}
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
                  {t("purchaseReturns.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, viewOp, editOp, postOp, creditOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={purchaseReturnListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "supplierId", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("purchaseReturns.searchPlaceholder"),
          },
          supplierId: {
            // The list may be longer than one page of options.
            onSearch: searchSuppliers,
            label: t("purchaseReturns.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          status: {
            label: t("purchaseReturns.fields.status"),
            options: Object.values(EPurchaseReturnStatus).map((value) => ({
              value,
              label: t(`purchaseReturns.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listPurchaseReturns" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("purchaseReturns.empty")}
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
