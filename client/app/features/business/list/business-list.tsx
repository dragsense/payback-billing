import {
  businessListQuerySchema,
  type IBusiness,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import { notify } from "~/components/layout-ui";
import {
  DataTable,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";

type BusinessRow = IBusiness & {
  user?: { firstName?: string; lastName?: string; email?: string } | null;
};

export function BusinessList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const toRoute = useLevelRoute();
  const impersonate = useOp(store, "impersonateBusiness");
  const remove = useOp(store, "deleteBusiness");
  const restore = useOp(store, "restoreBusiness");
  const showDeleted = params.deleted === true;
  const isMutation = impersonate.kind === "mutation";

  const page = data as IPaginatedResponse<BusinessRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("businesses.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<BusinessRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: t("common.fields.name"),
        meta: { className: "font-medium" },
      },
      {
        id: "owner",
        header: t("businesses.fields.owner"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.user ? (
            <div className="flex flex-col">
              <span>
                {[row.original.user.firstName, row.original.user.lastName]
                  .filter(Boolean)
                  .join(" ") || t("common.status.dash")}
              </span>
              <span className="text-xs">{row.original.user.email}</span>
            </div>
          ) : (
            t("common.status.dash")
          ),
      },
      {
        id: "subdomain",
        header: t("businesses.fields.subdomain"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.subdomain ?? t("businesses.noSubdomain"),
      },
      {
        id: "includeFeatures",
        header: t("businesses.fields.includeFeatures"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.includeFeatures?.length
            ? row.original.includeFeatures.join(", ")
            : t("common.status.dash"),
      },
      {
        id: "excludeFeatures",
        header: t("businesses.fields.excludeFeatures"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.excludeFeatures?.length
            ? row.original.excludeFeatures.join(", ")
            : t("common.status.dash"),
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
            <Button type="button" variant="outline" size="sm" asChild>
              <Link
                to={toRoute(APP_ROUTES.BUSINESS_DETAIL).replace(
                  ":id",
                  row.original.id,
                )}
              >
                {t("common.actions.open")}
              </Link>
            </Button>
            {impersonate.kind === "mutation" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={impersonate.isPending}
                onClick={() =>
                  impersonate.run({ businessId: row.original.id })
                }
              >
                {t("businesses.impersonate.action")}
              </Button>
            ) : null}
            {remove.kind === "mutation" && remove.allowed ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={remove.isPending}
                onClick={() =>
                  void remove
                    .run({ id: row.original.id })
                    .catch((error: unknown) => {
                      // e.g. "active subscription — suspend it first"
                      if (error instanceof Error) notify.error(error.message);
                    })
                }
              >
                {t("common.actions.delete")}
              </Button>
            ) : null}
          </div>
          ),
      },
    ],
    [t, toRoute, impersonate, remove, restore, showDeleted],
  );

  if (!isMutation) return null;

  return (
    <>
      <ListFilters
        schema={businessListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("businesses.searchPlaceholder"),
          },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("businesses.empty")}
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
            setParams({
              ...params,
              page: Number(params.page ?? 1) + 1,
            })
          }
        />
      ) : null}
    </>
  );
}
