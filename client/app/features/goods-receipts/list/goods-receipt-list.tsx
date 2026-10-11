import { Ban, CircleCheck, Eye, Pencil } from "lucide-react";
import {
  EGoodsReceiptStatus,
  goodsReceiptListQuerySchema,
  type IGoodsReceipt,
  type IPaginatedResponse,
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
import { useSupplierOptions } from "~/features/suppliers";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { GoodsReceiptStatusBadge } from "../view/goods-receipt-status-badge";

export function GoodsReceiptList({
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
  const viewOp = useOp(store, "getGoodsReceipt");
  const editOp = useOp(store, "updateGoodsReceipt");
  const postOp = useOp(store, "postGoodsReceipt");
  const cancelOp = useOp(store, "cancelGoodsReceipt");
  const remove = useOp(store, "deleteGoodsReceipt");

  const page = data as IPaginatedResponse<IGoodsReceipt> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("goodsReceipts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IGoodsReceipt>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("goodsReceipts.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "documentDate",
        header: t("goodsReceipts.fields.documentDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.documentDate),
      },
      {
        id: "supplier",
        header: t("goodsReceipts.fields.supplier"),
        cell: ({ row }) => row.original.supplier?.name ?? t("common.status.dash"),
      },
      {
        id: "challan",
        header: t("goodsReceipts.fields.supplierChallanNo"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.supplierChallanNo ?? t("common.status.dash"),
      },
      {
        id: "warehouse",
        header: t("goodsReceipts.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <GoodsReceiptStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EGoodsReceiptStatus.DRAFT;
          const isPosted = doc.status === EGoodsReceiptStatus.POSTED;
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
                  {t("goodsReceipts.view.action")}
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
                  {t("goodsReceipts.post.action")}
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
                  {t("goodsReceipts.cancel.action")}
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
        schema={goodsReceiptListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "supplierId", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("goodsReceipts.searchPlaceholder"),
          },
          supplierId: {
            label: t("goodsReceipts.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          status: {
            label: t("goodsReceipts.fields.status"),
            options: Object.values(EGoodsReceiptStatus).map((value) => ({
              value,
              label: t(`goodsReceipts.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listGoodsReceipts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("goodsReceipts.empty")}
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
