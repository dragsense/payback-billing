import { Pencil } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import {
  staffListQuerySchema,
  type IStaff,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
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
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { formatAmount, STAFF_PAY_TYPE_KEYS } from "../format";

type StaffRow = IStaff & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function StaffList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const toRoute = useLevelRoute();
  const editOp = useOp(store, "updateStaff");
  const remove = useOp(store, "deleteStaff");
  const restore = useOp(store, "restoreStaff");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<StaffRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("staff.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<StaffRow>[]>(
    () => [
      {
        id: "name",
        header: t("common.fields.name"),
        meta: { className: "font-medium" },
        cell: ({ row }) => {
          const first = row.original.user?.firstName ?? "";
          const last = row.original.user?.lastName ?? "";
          const name = [first, last].filter(Boolean).join(" ");
          return name || t("common.status.dash");
        },
      },
      {
        id: "email",
        header: t("common.fields.email"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.user?.email ?? t("common.status.dash"),
      },
      {
        id: "specialization",
        header: t("staff.fields.specialization"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.specialization ?? t("common.status.dash"),
      },
      {
        id: "experience",
        header: t("staff.fields.experience"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.experience != null
            ? t("staff.yearsExperience", { count: row.original.experience })
            : t("common.status.dash"),
      },
      {
        id: "pay",
        header: t("staff.pay.section"),
        // Absent for a viewer without `staff:view_pay`.
        cell: ({ row }) =>
          row.original.payType ? (
            <>
              <span className="tabular-nums">
                {<Money value={row.original.salary ?? 0} symbol={row.original.currencySymbol} />}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t(STAFF_PAY_TYPE_KEYS[row.original.payType])}
              </span>
            </>
          ) : (
            t("common.status.dash")
          ),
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
                to={toRoute(APP_ROUTES.STAFF_DETAIL).replace(
                  ":id",
                  row.original.id,
                )}
              >
                {t("common.actions.open")}
              </Link>
            </Button>
            {editOp.allowed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => editOp.open(row.original)}
              >
                <Pencil className="size-3.5" />
                {t("common.actions.edit")}
              </Button>
            ) : null}
            <DeleteRowButton op={remove} id={row.original.id} />
          </div>
          ),
      },
    ],
    [t, intlLocale, toRoute, editOp, remove, restore, showDeleted],
  );

  if (editOp.kind !== "mutation") {
    return null;
  }

  return (
    <>
      <ListFilters
        schema={staffListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "payType", "isActive", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("staff.searchPlaceholder"),
          },
          isActive: { label: t("staff.activeOnly") },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <ListStats store={store} name="listStaff" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("staff.empty")}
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
