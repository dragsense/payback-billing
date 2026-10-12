import {
  EClientType,
  clientListQuerySchema,
  type IClient,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import {
  Combobox,
  DataTable,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
  ListStats,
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
  const typeOp = useOp(store, "updateClientType");
  const accountOp = useOp(store, "updateClientAccount");
  const typeOptions = useMemo(
    () =>
      Object.values(EClientType).map((value) => ({
        value,
        label: t(`clients.types.${value}`),
      })),
    [t],
  );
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
        id: "clientType",
        header: t("clients.fields.clientType"),
        cell: ({ row }) => {
          const current = row.original.clientType ?? EClientType.B2B;
          // Changed in place by whoever may edit clients; read-only otherwise.
          if (showDeleted || !typeOp.allowed || typeOp.kind !== "mutation") {
            return t(`clients.types.${current}`);
          }
          return (
            <div className="w-40">
              <Combobox
                options={typeOptions}
                value={current}
                onChange={(clientType) => {
                  if (clientType && clientType !== current) {
                    void typeOp
                      .run({ id: row.original.id, clientType })
                      .catch(() => {});
                  }
                }}
              />
            </div>
          );
        },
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
            {accountOp.allowed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => accountOp.open(row.original)}
              >
                {t("clients.account.action")}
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
                    .catch(() => {})
                }
              >
                {t("common.actions.delete")}
              </Button>
            ) : null}
          </div>
          ),
      },
    ],
    [t, toRoute, remove, restore, accountOp, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={clientListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "clientType", "isActive", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("clients.searchPlaceholder"),
          },
          clientType: {
            label: t("clients.fields.clientType"),
            options: typeOptions,
          },
          isActive: { label: t("clients.activeOnly") },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <ListStats store={store} name="listClients" />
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
