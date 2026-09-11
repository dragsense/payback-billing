import {
  EScheduleStatus,
  type IPaginatedResponse,
  type ISchedule,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  ListPagination,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";

const SCHEDULE_STATUS_KEYS: Partial<Record<EScheduleStatus, TranslationKey>> = {
  [EScheduleStatus.ACTIVE]: "schedules.status.active",
  [EScheduleStatus.PAUSED]: "schedules.status.paused",
  [EScheduleStatus.COMPLETED]: "schedules.status.completed",
  [EScheduleStatus.FAILED]: "schedules.status.failed",
  [EScheduleStatus.CANCELLED]: "schedules.status.cancelled",
};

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
        cell: ({ row }) => (
          <>
            {row.original.title || row.original.action}
            {row.original.entityId ? (
              <span className="ml-1 text-xs text-muted-foreground">
                {row.original.entityId.slice(0, 8)}…
              </span>
            ) : null}
          </>
        ),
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
            row.original.status === ("active" as EScheduleStatus);
          if (!canCancel) return null;
          return (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cancelOp.isPending}
              onClick={() => void cancelOp.run(row.original.id)}
            >
              {t("common.actions.cancel")}
            </Button>
          );
        },
      },
    ],
    [t, formatDateTime, cancelOp],
  );

  return (
    <>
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
