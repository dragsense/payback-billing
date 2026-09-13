import {
  clientListQuerySchema,
  type IClient,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import {
  DataTable,
  ListPagination,
  RestoreRowButton,
  notify,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";

type ClientRow = IClient & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function ClientList({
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
  const remove = useOp(store, "deleteClient");
  const restore = useOp(store, "restoreClient");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<ClientRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ClientRow>[]>(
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
                to={toRoute(APP_ROUTES.CLIENT_DETAIL).replace(
                  ":id",
                  row.original.id,
                )}
              >
                {t("common.actions.open")}
              </Link>
            </Button>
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
    [t, toRoute, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={clientListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "isActive", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("clients.searchPlaceholder"),
          },
          isActive: { label: t("clients.activeOnly") },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("clients.empty")}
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
