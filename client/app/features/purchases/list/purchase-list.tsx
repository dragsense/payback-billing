import { Ban, CircleCheck, Eye, Pencil } from "lucide-react";
import {
  EPurchaseStatus,
  purchaseListQuerySchema,
  type IPaginatedResponse,
  type IPurchase,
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
import { PurchaseStatusBadge } from "../view/purchase-status-badge";

export function PurchaseList({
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
  const viewOp = useOp(store, "getPurchase");
  const editOp = useOp(store, "updatePurchase");
  const postOp = useOp(store, "postPurchase");
  const cancelOp = useOp(store, "cancelPurchase");
  const remove = useOp(store, "deletePurchase");

  const page = data as IPaginatedResponse<IPurchase> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("purchases.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IPurchase>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("purchases.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "purchaseDate",
        header: t("purchases.fields.purchaseDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.purchaseDate),
      },
      {
        id: "supplier",
        header: t("purchases.fields.supplier"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {row.original.supplier?.name ?? t("common.status.dash")}
            </p>
            {row.original.supplierInvoiceNo ? (
              <p className="truncate text-xs text-muted-foreground">
                {row.original.supplierInvoiceNo}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "dueDate",
        header: t("purchases.fields.dueDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.dueDate
            ? formatDate(row.original.dueDate)
            : t("common.status.dash"),
      },
      {
        id: "total",
        header: t("purchases.fields.total"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money value={row.original.totalAmount} currency={row.original.currency} />
        ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => <PurchaseStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EPurchaseStatus.DRAFT;
          const isPosted = doc.status === EPurchaseStatus.POSTED;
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
                  {t("purchases.view.action")}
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
                  {t("purchases.post.action")}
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
                  {t("purchases.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, viewOp, editOp, postOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={purchaseListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "supplierId", "status", "purchaseDate"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("purchases.searchPlaceholder"),
          },
          supplierId: {
            // The list may be longer than one page of options.
            onSearch: searchSuppliers,
            label: t("purchases.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          status: {
            label: t("purchases.fields.status"),
            options: Object.values(EPurchaseStatus).map((value) => ({
              value,
              label: t(`purchases.statuses.${value}`),
            })),
          },
          purchaseDate: { label: t("purchases.fields.purchaseDate") },
        }}
      />
      <ListStats store={store} name="listPurchases" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("purchases.empty")}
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
