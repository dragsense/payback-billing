import {
  ticketListQuerySchema,
  type ETicketStatus,
  type IPaginatedResponse,
  type ITicket,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
import {
  TICKET_CATEGORY_KEYS,
  TICKET_PRIORITY_KEYS,
  TICKET_STATUS_KEYS,
  TICKET_STATUS_VARIANT,
} from "../labels";

export function TicketList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const toRoute = useLevelRoute();
  const remove = useOp(store, "deleteTicket");
  const restore = useOp(store, "restoreTicket");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<ITicket> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("tickets.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ITicket>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("tickets.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "status",
        header: t("tickets.fields.status"),
        cell: ({ row }) => (
          <Badge variant={TICKET_STATUS_VARIANT[row.original.status]}>
            {t(TICKET_STATUS_KEYS[row.original.status])}
          </Badge>
        ),
      },
      {
        id: "priority",
        header: t("tickets.fields.priority"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => t(TICKET_PRIORITY_KEYS[row.original.priority]),
      },
      {
        id: "category",
        header: t("tickets.fields.category"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => t(TICKET_CATEGORY_KEYS[row.original.category]),
      },
      {
        id: "createdBy",
        header: t("tickets.fields.createdBy"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.createdBy?.email ?? t("common.status.dash"),
      },
      {
        id: "createdAt",
        header: t("tickets.fields.createdAt"),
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
                  to={toRoute(APP_ROUTES.TICKET_DETAIL).replace(
                    ":id",
                    row.original.id,
                  )}
                >
                  {t("common.actions.open")}
                </Link>
              </Button>
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          ),
      },
    ],
    [t, formatDate, toRoute, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={ticketListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status", "priority", "category", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("tickets.searchPlaceholder"),
          },
          status: {
            label: t("tickets.fields.status"),
            options: (Object.keys(TICKET_STATUS_KEYS) as ETicketStatus[]).map(
              (status) => ({
                label: t(TICKET_STATUS_KEYS[status]),
                value: status,
              }),
            ),
          },
          priority: {
            label: t("tickets.fields.priority"),
            options: Object.entries(TICKET_PRIORITY_KEYS).map(
              ([value, key]) => ({ label: t(key), value }),
            ),
          },
          category: {
            label: t("tickets.fields.category"),
            options: Object.entries(TICKET_CATEGORY_KEYS).map(
              ([value, key]) => ({ label: t(key), value }),
            ),
          },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <ListStats store={store} name="listTickets" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("tickets.empty")}
      />
      {page ? (
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({ ...params, page: Math.max(1, Number(params.page ?? 1) - 1) })
          }
          onNext={() => setParams({ ...params, page: Number(params.page ?? 1) + 1 })}
        />
      ) : null}
    </>
  );
}
