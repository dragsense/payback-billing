import {
  EScheduleStatus,
  type IPaginatedResponse,
  type ISchedule,
} from "@payback-billing/contracts";
import { ListPagination } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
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

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("schedules.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("schedules.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.title")}</TableHead>
                <TableHead>{t("schedules.fields.frequency")}</TableHead>
                <TableHead>{t("schedules.fields.nextRun")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const canCancel =
                  cancelOp.kind === "mutation" &&
                  cancelOp.allowed &&
                  row.status === ("active" as EScheduleStatus);
                const statusKey =
                  SCHEDULE_STATUS_KEYS[row.status as EScheduleStatus];
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.title || row.action}
                      {row.entityId ? (
                        <span className="ml-1 text-xs text-muted-foreground">
                          {row.entityId.slice(0, 8)}…
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.frequency}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.nextRunDate
                        ? formatDateTime(row.nextRunDate)
                        : t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-muted-foreground capitalize">
                      {statusKey ? t(statusKey) : row.status}
                    </TableCell>
                    <TableCell className="text-right">
                      {canCancel ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={cancelOp.isPending}
                          onClick={() => void cancelOp.run(row.id)}
                        >
                          {t("common.actions.cancel")}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : null}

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
