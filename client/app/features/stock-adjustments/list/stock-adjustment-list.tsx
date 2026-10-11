import { Ban, BadgeCheck, CircleCheck, Eye, Pencil } from "lucide-react";
import {
  EStockAdjustmentReason,
  EStockAdjustmentStatus,
  stockAdjustmentListQuerySchema,
  type IPaginatedResponse,
  type IStockAdjustment,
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
import { StockAdjustmentStatusBadge } from "../view/stock-adjustment-status-badge";

export function StockAdjustmentList({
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
  const viewOp = useOp(store, "getStockAdjustment");
  const editOp = useOp(store, "updateStockAdjustment");
  const postOp = useOp(store, "postStockAdjustment");
  const approveOp = useOp(store, "approveStockAdjustment");
  const cancelOp = useOp(store, "cancelStockAdjustment");
  const remove = useOp(store, "deleteStockAdjustment");

  const page = data as IPaginatedResponse<IStockAdjustment> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("stockAdjustments.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IStockAdjustment>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("stockAdjustments.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "adjustmentDate",
        header: t("stockAdjustments.fields.adjustmentDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.adjustmentDate),
      },
      {
        id: "reason",
        header: t("stockAdjustments.fields.reason"),
        cell: ({ row }) => t(`stockAdjustments.reasons.${row.original.reason}`),
      },
      {
        id: "warehouse",
        header: t("stockAdjustments.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "notes",
        header: t("stockAdjustments.fields.notes"),
        meta: { className: "max-w-56 truncate text-muted-foreground" },
        cell: ({ row }) => row.original.notes,
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <StockAdjustmentStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EStockAdjustmentStatus.DRAFT;
          const isWaiting =
            doc.status === EStockAdjustmentStatus.PENDING_APPROVAL;
          const isPosted = doc.status === EStockAdjustmentStatus.POSTED;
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
                  {t("stockAdjustments.view.action")}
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
              {isDraft && postOp.allowed && postOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={postOp.isPending}
                  onClick={() => void postOp.run({ id: doc.id }).catch(() => {})}
                >
                  <CircleCheck className="size-3.5" />
                  {t("stockAdjustments.post.action")}
                </Button>
              ) : null}
              {isWaiting && approveOp.allowed && approveOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={approveOp.isPending}
                  onClick={() =>
                    void approveOp.run({ id: doc.id }).catch(() => {})
                  }
                >
                  <BadgeCheck className="size-3.5" />
                  {t("stockAdjustments.approve.action")}
                </Button>
              ) : null}
              {/* Posted: reversed. Waiting: withdrawn. Either way it asks why. */}
              {(isPosted || isWaiting) && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {isWaiting
                    ? t("stockAdjustments.cancel.reject")
                    : t("stockAdjustments.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, viewOp, editOp, postOp, approveOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={stockAdjustmentListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "reason", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("stockAdjustments.searchPlaceholder"),
          },
          reason: {
            label: t("stockAdjustments.fields.reason"),
            options: Object.values(EStockAdjustmentReason).map((value) => ({
              value,
              label: t(`stockAdjustments.reasons.${value}`),
            })),
          },
          status: {
            label: t("stockAdjustments.fields.status"),
            options: Object.values(EStockAdjustmentStatus).map((value) => ({
              value,
              label: t(`stockAdjustments.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listStockAdjustments" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("stockAdjustments.empty")}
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
