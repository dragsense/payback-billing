import { Ban, CircleCheck, Eye, Pencil } from "lucide-react";
import {
  ELandedCostStatus,
  landedCostListQuerySchema,
  type ILandedCost,
  type IPaginatedResponse,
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
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { LandedCostStatusBadge } from "../view/landed-cost-status-badge";

export function LandedCostList({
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
  const viewOp = useOp(store, "getLandedCost");
  const editOp = useOp(store, "updateLandedCost");
  const postOp = useOp(store, "postLandedCost");
  const cancelOp = useOp(store, "cancelLandedCost");
  const remove = useOp(store, "deleteLandedCost");

  const page = data as IPaginatedResponse<ILandedCost> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("landedCosts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ILandedCost>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("landedCosts.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "costDate",
        header: t("landedCosts.fields.costDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.costDate),
      },
      {
        id: "target",
        header: t("landedCosts.fields.target"),
        cell: ({ row }) =>
          row.original.goodsReceipt?.documentNo ??
          row.original.purchase?.documentNo ??
          t("common.status.dash"),
      },
      {
        id: "method",
        header: t("landedCosts.fields.method"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => t(`landedCosts.methods.${row.original.method}`),
      },
      {
        id: "total",
        header: t("landedCosts.fields.total"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money
            value={row.original.totalAmount}
            currency={row.original.currency}
          />
        ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => <LandedCostStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === ELandedCostStatus.DRAFT;
          const isPosted = doc.status === ELandedCostStatus.POSTED;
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
                  {t("landedCosts.view.action")}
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
                  {t("landedCosts.post.action")}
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
                  {t("landedCosts.cancel.action")}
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
        schema={landedCostListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("landedCosts.searchPlaceholder"),
          },
          status: {
            label: t("landedCosts.fields.status"),
            options: Object.values(ELandedCostStatus).map((value) => ({
              value,
              label: t(`landedCosts.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listLandedCosts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("landedCosts.empty")}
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
