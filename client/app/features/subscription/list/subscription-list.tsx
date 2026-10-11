import {
  subscriptionListQuerySchema,
  type IPaginatedResponse,
  type ISubscription,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Eye } from "lucide-react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
  ListStats,
  Money,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { STATUS_LABEL_KEYS } from "../form/options";

export function SubscriptionList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const updateOp = useOp(store, "updateSubscription");
  const viewOp = useOp(store, "getSubscription");
  const remove = useOp(store, "deleteSubscription");
  const restore = useOp(store, "restoreSubscription");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<ISubscription> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("subscriptions.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ISubscription>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("subscriptions.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "status",
        header: t("subscriptions.fields.status"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => t(STATUS_LABEL_KEYS[row.original.status]),
      },
      {
        id: "price",
        header: t("subscriptions.fields.price"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          <Money
            value={Number(row.original.price)}
            currency={row.original.billingCurrency}
          />,
      },
        {
        id: "discountPercentage",
        header: t("subscriptions.fields.discount"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          `${Number(row.original.discountPercentage).toFixed(2)} ${row.original.billingCurrency}`,
      },
         {
        id: "integrationFee",
        header: t("subscriptions.fields.integrationFee"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          <Money
            value={Number(row.original.integrationFee)}
            currency={row.original.billingCurrency}
          />,
      },
         {
        id: "yearlyDiscount",
        header: t("subscriptions.fields.yearlyDiscount"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          `${Number(row.original.yearlyDiscount).toFixed(2)} ${row.original.billingCurrency}`,
      },
      {
        id: "features",
        header: t("subscriptions.fields.features"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          (row.original.features ?? []).join(", ") ||
          t("subscriptions.noFeatures"),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          showDeleted ? (
            <RestoreRowButton op={restore} id={row.original.id} />
          ) : (
            <div className="flex justify-end gap-2">
              {viewOp.allowed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => viewOp.open({ id: row.original.id })}
                >
                  <Eye className="size-3.5" />
                  {t("common.actions.view")}
                </Button>
              ) : null}
              {updateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateOp.open(row.original)}
                >
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          ),
      },
    ],
    [t, updateOp, viewOp, remove, restore, showDeleted],
  );

  if (updateOp.kind !== "mutation") {
    return null;
  }

  return (
    <>
      <ListFilters
        schema={subscriptionListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status", "billingCurrency", "priceMin", "priceMax"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("subscriptions.searchPlaceholder"),
          },
          status: { label: t("common.fields.status") },
          billingCurrency: { label: t("common.fields.currency") },
          priceMin: { label: t("subscriptions.filters.priceMin") },
          priceMax: { label: t("subscriptions.filters.priceMax") },
        }}
      />
      <ListStats store={store} name="listSubscriptions" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("subscriptions.empty")}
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
