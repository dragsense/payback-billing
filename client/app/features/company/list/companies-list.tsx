import {
  companyListQuerySchema,
  type ICompany,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { Eye, Pencil } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
  ListStats,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";

/**
 * Just the companies — name, tax numbers, side and location — with edit,
 * delete and restore. The business / client each belongs to lives on the
 * company's own detail page.
 */
export function CompaniesList({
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
  const toRoute = useLevelRoute();
  const edit = useOp(store, "updateCompany");
  const remove = useOp(store, "deleteCompany");
  const restore = useOp(store, "restoreCompany");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<ICompany> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("companies.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ICompany>[]>(
    () => [
      {
        id: "companyName",
        header: t("companyInformation.fields.companyName"),
        cell: ({ row }) => (
          <Link
            to={toRoute(APP_ROUTES.COMPANY_DETAIL).replace(":id", row.original.id)}
            className="font-medium hover:underline"
          >
            {row.original.companyName || t("common.status.dash")}
          </Link>
        ),
      },
      {
        id: "ntn",
        header: t("companyInformation.fields.ntnOrCnic"),
        meta: { className: "font-mono text-muted-foreground" },
        cell: ({ row }) => row.original.ntn || t("common.status.dash"),
      },
      {
        id: "strn",
        header: t("businesses.fields.strn"),
        meta: { className: "font-mono text-muted-foreground" },
        cell: ({ row }) => row.original.strn || t("common.status.dash"),
      },
      {
        id: "type",
        header: t("companies.fields.side"),
        cell: ({ row }) => <Badge variant="outline">{row.original.type}</Badge>,
      },
      {
        id: "registered",
        header: t("companyInformation.fields.isRegistered"),
        cell: ({ row }) =>
          row.original.isRegistered ? (
            <Badge variant="secondary">{t("common.status.yes")}</Badge>
          ) : (
            <span className="text-muted-foreground">{t("common.status.no")}</span>
          ),
      },
      {
        id: "location",
        header: t("companies.fields.location"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          [row.original.companyProvince, row.original.companyCountry]
            .filter(Boolean)
            .join(", ") || t("common.status.dash"),
      },
      {
        id: "createdAt",
        header: t("common.fields.createdAt"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.createdAt),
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
                  to={toRoute(APP_ROUTES.COMPANY_DETAIL).replace(
                    ":id",
                    row.original.id,
                  )}
                >
                  <Eye className="size-3.5" />
                  {t("common.actions.view")}
                </Link>
              </Button>
              {edit.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => edit.open({ company: row.original })}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} iconOnly />
            </div>
          ),
      },
    ],
    [t, toRoute, formatDate, edit, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={companyListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "type", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("companies.searchPlaceholder"),
          },
          type: { label: t("companies.fields.side") },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <ListStats store={store} name="listCompaniesPage" />

      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("companies.empty")}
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
