import {
  EScheduleStatus,
  type IPaginatedResponse,
  type ISchedule,
} from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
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
  const { t, intlLocale } = useI18n();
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
    <Page title={t("schedules.title")} description={t("schedules.description")}>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("schedules.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        {rows.map((row) => {
          const canCancel =
            cancelOp.kind === "mutation" &&
            cancelOp.allowed &&
            row.status === ("active" as EScheduleStatus);
          const statusKey = SCHEDULE_STATUS_KEYS[row.status as EScheduleStatus];
          return (
            <CardRow
              key={row.id}
              title={row.title || row.action}
              actions={
                canCancel ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={cancelOp.isPending}
                    onClick={() => void cancelOp.run(row.id)}
                  >
                    {t("common.actions.cancel")}
                  </Button>
                ) : (
                  <span className="text-xs capitalize text-muted-foreground">
                    {statusKey ? t(statusKey) : row.status}
                  </span>
                )
              }
            >
              <p className="text-sm text-muted-foreground">
                {row.frequency} · {t("schedules.fields.nextRun")}{" "}
                {row.nextRunDate
                  ? new Date(row.nextRunDate).toLocaleString(intlLocale)
                  : t("common.status.dash")}
                {row.entityId ? ` · ${row.entityId.slice(0, 8)}…` : ""}
              </p>
            </CardRow>
          );
        })}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("schedules.empty")}</p>
        ) : null}
      </div>

      {page && page.lastPage > 1 ? (
        <div className="mt-4 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={Number(params.page ?? 1) <= 1}
            onClick={() =>
              setParams({
                ...params,
                page: Math.max(1, Number(params.page ?? 1) - 1),
              })
            }
          >
            {t("common.actions.previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("common.pagination.page", {
              page: page.page,
              last: page.lastPage,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!page.hasNextPage}
            onClick={() =>
              setParams({
                ...params,
                page: Number(params.page ?? 1) + 1,
              })
            }
          >
            {t("common.actions.next")}
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
