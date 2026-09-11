import type {
  ETicketStatus,
  IPaginatedResponse,
  ITicket,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  RestoreRowButton,
  TrashToggle,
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

  const statusFilter = typeof params.status === "string" ? params.status : "";

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <select
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
          value={statusFilter}
          aria-label={t("tickets.fields.status")}
          onChange={(e) =>
            setParams({ ...params, page: 1, status: e.target.value || undefined })
          }
        >
          <option value="">{t("tickets.fields.status")}</option>
          {(Object.keys(TICKET_STATUS_KEYS) as ETicketStatus[]).map((status) => (
            <option key={status} value={status}>
              {t(TICKET_STATUS_KEYS[status])}
            </option>
          ))}
        </select>
        <TrashToggle params={params} setParams={setParams} />
      </div>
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
