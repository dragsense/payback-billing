import { Ban, CircleCheck, Eye, Pencil } from "lucide-react";
import {
  EOpeningStockStatus,
  openingStockListQuerySchema,
  type IOpeningStock,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  type TableColumnDef,

  Money,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { OpeningStockStatusBadge } from "../view/opening-stock-status-badge";

export function OpeningStockList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { symbol } = useCurrencyFormat();
  const { formatDate } = useDateFormat();
  const viewOp = useOp(store, "getOpeningStock");
  const editOp = useOp(store, "updateOpeningStock");
  const postOp = useOp(store, "postOpeningStock");
  const cancelOp = useOp(store, "cancelOpeningStock");
  const remove = useOp(store, "deleteOpeningStock");

  const page = data as IPaginatedResponse<IOpeningStock> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("openingStocks.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IOpeningStock>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("openingStocks.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "documentDate",
        header: t("openingStocks.fields.documentDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.documentDate),
      },
      {
        id: "warehouse",
        header: t("openingStocks.fields.warehouse"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.warehouse?.name ?? t("common.status.dash"),
      },
      {
        id: "totalValue",
        header: t("openingStocks.fields.totalValue"),
        meta: { className: "tabular-nums" },
        cell: ({ row }) => <Money value={row.original.totalValue} symbol={symbol} />,
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <OpeningStockStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EOpeningStockStatus.DRAFT;
          const isPosted = doc.status === EOpeningStockStatus.POSTED;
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
                  {t("openingStocks.view.action")}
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
                  {t("openingStocks.post.action")}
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
                  {t("openingStocks.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, symbol, formatDate, viewOp, editOp, postOp, cancelOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={openingStockListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("openingStocks.searchPlaceholder"),
          },
          status: {
            label: t("openingStocks.fields.status"),
            options: Object.values(EOpeningStockStatus).map((value) => ({
              value,
              label: t(`openingStocks.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listOpeningStocks" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("openingStocks.empty")}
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
