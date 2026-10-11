import { Ban, CircleCheck, ClipboardList, Eye } from "lucide-react";
import {
  EStockCountStatus,
  stockCountListQuerySchema,
  type IPaginatedResponse,
  type IStockCount,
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
import { StockCountStatusBadge } from "../view/stock-count-status-badge";

export function StockCountList({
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
  const sheetOp = useOp(store, "getStockCount");
  const postOp = useOp(store, "postStockCount");
  const cancelOp = useOp(store, "cancelStockCount");
  const remove = useOp(store, "deleteStockCount");

  const page = data as IPaginatedResponse<IStockCount> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("stockCounts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IStockCount>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("stockCounts.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "countDate",
        header: t("stockCounts.fields.countDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.countDate),
      },
      {
        id: "warehouse",
        header: t("stockCounts.fields.warehouse"),
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "notes",
        header: t("stockCounts.fields.notes"),
        meta: { className: "max-w-56 truncate text-muted-foreground" },
        cell: ({ row }) => row.original.notes ?? t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => <StockCountStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isOpen = doc.status === EStockCountStatus.DRAFT;
          return (
            <div className="flex justify-end gap-2">
              {/* An open count's sheet is where the quantities are entered. */}
              {sheetOp.allowed && sheetOp.kind === "query" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => sheetOp.open(doc, { id: doc.id })}
                >
                  {isOpen ? (
                    <ClipboardList className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                  {isOpen
                    ? t("stockCounts.sheet.action")
                    : t("stockCounts.sheet.view")}
                </Button>
              ) : null}
              {isOpen && postOp.allowed && postOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={postOp.isPending}
                  onClick={() => void postOp.run({ id: doc.id }).catch(() => {})}
                >
                  <CircleCheck className="size-3.5" />
                  {t("stockCounts.post.action")}
                </Button>
              ) : null}
              {isOpen && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {t("stockCounts.cancel.action")}
                </Button>
              ) : null}
              {isOpen ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, sheetOp, postOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={stockCountListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("stockCounts.searchPlaceholder"),
          },
          status: {
            label: t("stockCounts.fields.status"),
            options: Object.values(EStockCountStatus).map((value) => ({
              value,
              label: t(`stockCounts.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listStockCounts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("stockCounts.empty")}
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
