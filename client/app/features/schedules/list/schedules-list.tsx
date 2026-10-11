import {
  EScheduleStatus,
  scheduleListQuerySchema,
  type IPaginatedResponse,
  type ISchedule,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  ListPagination,
  type TableColumnDef,
  ListStats,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { SCHEDULE_STATUS_KEYS, scheduleTarget } from "../labels";

export function SchedulesList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();
  const cancelOp = useOp(store, "cancelSchedule");
  const detailOp = useOp(store, "getSchedule");
  const page = data as IPaginatedResponse<ISchedule> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("schedules.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ISchedule>[]>(
    () => [
      {
        id: "title",
        header: t("common.fields.title"),
        meta: { className: "font-medium" },
        cell: ({ row }) => row.original.title || row.original.action,
      },
      {
        // Names the creator stored on the schedule — no raw ids in the table.
        id: "target",
        header: t("schedules.fields.target"),
        cell: ({ row }) => {
          const target = scheduleTarget(row.original);
          if (!target.name && !target.subscription) {
            return (
              <span className="text-muted-foreground">
                {t("common.status.dash")}
              </span>
            );
          }
          return (
            <div className="grid">
              <span>{target.name ?? t("common.status.dash")}</span>
              {target.subscription ? (
                <span className="text-xs text-muted-foreground">
                  {target.subscription}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "frequency",
        header: t("schedules.fields.frequency"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "nextRun",
        header: t("schedules.fields.nextRun"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.nextRunDate
            ? formatDateTime(row.original.nextRunDate)
            : t("common.status.dash"),
      },
      {
        id: "lastRun",
        header: t("schedules.fields.lastRun"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.lastRunAt
            ? formatDateTime(row.original.lastRunAt)
            : t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        meta: { className: "text-muted-foreground capitalize" },
        cell: ({ row }) => {
          const statusKey =
            SCHEDULE_STATUS_KEYS[row.original.status as EScheduleStatus];
          return statusKey ? t(statusKey) : row.original.status;
        },
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const canCancel =
            cancelOp.kind === "mutation" &&
            cancelOp.allowed &&
            row.original.status === EScheduleStatus.ACTIVE;
          return (
            <div className="flex items-center justify-end gap-2">
              {detailOp.kind === "query" && detailOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => detailOp.open({ id: row.original.id })}
                >
                  {t("common.actions.view")}
                </Button>
              ) : null}
              {canCancel ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cancelOp.isPending}
                  onClick={() => void cancelOp.run(row.original.id)}
                >
                  {t("common.actions.cancel")}
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [t, formatDateTime, cancelOp, detailOp],
  );

  return (
    <>
      <ListFilters
        schema={scheduleListQuerySchema}
        params={params}
        setParams={setParams}
        showTrashToggle={false}
        names={["search", "status", "frequency", "nextRunDate", "lastRunAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("schedules.searchPlaceholder"),
          },
          status: {
            label: t("common.fields.status"),
            options: Object.entries(SCHEDULE_STATUS_KEYS).map(
              ([value, key]) => ({ label: key ? t(key) : value, value }),
            ),
          },
          frequency: { label: t("schedules.fields.frequency") },
          nextRunDate: { label: t("schedules.fields.nextRun") },
          lastRunAt: { label: t("schedules.fields.lastRun") },
        }}
      />
      <ListStats store={store} name="listSchedules" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("schedules.empty")}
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
