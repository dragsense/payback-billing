import {
  clientSubscriptionPlanListQuerySchema,
  type IClientSubscriptionPlan,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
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
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function ClientSubscriptionPlanList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const updateOp = useOp(store, "updateClientSubscriptionPlan");
  const remove = useOp(store, "deleteClientSubscriptionPlan");
  const restore = useOp(store, "restoreClientSubscriptionPlan");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<IClientSubscriptionPlan> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clientSubscriptionPlans.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IClientSubscriptionPlan>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("clientSubscriptionPlans.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "status",
        header: t("clientSubscriptionPlans.fields.status"),
        cell: ({ row }) =>
          row.original.enabled ? (
            <Badge variant="success">{t("clientSubscriptionPlans.enabled")}</Badge>
          ) : (
            <Badge variant="secondary">
              {t("clientSubscriptionPlans.disabled")}
            </Badge>
          ),
      },
      {
        id: "price",
        header: t("clientSubscriptionPlans.fields.price"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.price != null
            ? <Money
                value={Number(row.original.price)}
                currency={row.original.billingCurrency}
              />
            : t("common.status.dash"),
      },
      {
        id: "billingFrequency",
        header: t("clientSubscriptionPlans.fields.billingFrequency"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.billingFrequency ?? t("common.status.dash"),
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
    [t, updateOp, remove, restore, showDeleted],
  );

  if (updateOp.kind !== "mutation") return null;

  return (
    <>
      <ListFilters
        schema={clientSubscriptionPlanListQuerySchema}
        params={params}
        setParams={setParams}
        names={[
          "search",
          "enabled",
          "billingFrequency",
          "billingCurrency",
          "priceMin",
          "priceMax",
        ]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("clientSubscriptionPlans.searchPlaceholder"),
          },
          enabled: { label: t("clientSubscriptionPlans.enabledOnly") },
          billingFrequency: {
            label: t("clientSubscriptionPlans.fields.billingFrequency"),
          },
          billingCurrency: { label: t("common.fields.currency") },
          priceMin: { label: t("clientSubscriptionPlans.filters.priceMin") },
          priceMax: { label: t("clientSubscriptionPlans.filters.priceMax") },
        }}
      />
      <ListStats store={store} name="listClientSubscriptionPlans" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("clientSubscriptionPlans.empty")}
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
