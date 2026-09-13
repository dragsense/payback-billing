import type { ReactNode } from "react";
import {
  EScheduleExecutionStatus,
  EScheduleTargetType,
  type ISchedule,
  type IScheduleExecution,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import type { QueryOpComponentProps } from "~/ops";
import { SCHEDULE_STATUS_KEYS, scheduleTarget } from "../labels";

/**
 * `getSchedule` op component — opened with `open({ id })`, fetches
 * `GET /schedules/:id` and shows everything recorded for that job, including
 * its run history. Executions live on the schedule itself
 * (`executionHistory`), so one read covers both.
 */
export function ScheduleDetailModal({
  isOpen,
  close,
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t } = useI18n();

  if (!isOpen) return null;

  const schedule = data as ISchedule | null | undefined;

  return (
    <Modal
      open={isOpen}
      title={t("schedules.view.title")}
      description={schedule?.title ?? undefined}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("schedules.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      {isPending && !schedule ? (
        <p className="text-sm text-muted-foreground">
          {t("common.status.loading")}
        </p>
      ) : schedule ? (
        <ScheduleDetailBody schedule={schedule} />
      ) : null}
    </Modal>
  );
}

function ScheduleDetailBody({ schedule }: { schedule: ISchedule }) {
  const { t } = useI18n();
  const { formatDate, formatDateTime } = useDateFormat();

  const target = scheduleTarget(schedule);
  const statusKey = SCHEDULE_STATUS_KEYS[schedule.status];
  const frequencyKey = `schedules.frequency.${schedule.frequency}` as TranslationKey;
  // Names are read above; what is left is the action's own payload.
  const { targetType, targetName, subscriptionName, ...payload } =
    schedule.data ?? {};
  const executions = schedule.executionHistory ?? [];

  const dateTime = (value: string | Date | null | undefined) =>
    value ? formatDateTime(new Date(value)) : null;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {statusKey ? (
          <Badge variant="outline">{t(statusKey)}</Badge>
        ) : (
          <Badge variant="outline">{schedule.status}</Badge>
        )}
        <Badge variant="secondary">{t(frequencyKey)}</Badge>
        <span className="text-xs text-muted-foreground">
          {schedule.lastRunAt
            ? t("schedules.view.lastRanAt", {
                when: formatDateTime(new Date(schedule.lastRunAt)),
              })
            : t("schedules.view.neverRan")}
        </span>
      </div>

      <Section title={t("schedules.view.sections.target")}>
        <Rows>
          <Row
            label={
              targetType === EScheduleTargetType.CLIENT
                ? t("schedules.fields.client")
                : targetType === EScheduleTargetType.BUSINESS
                  ? t("schedules.fields.business")
                  : t("schedules.fields.target")
            }
            value={target.name}
          />
          <Row
            label={t("schedules.fields.subscription")}
            value={target.subscription}
          />
          <Row label={t("schedules.fields.entityId")} value={schedule.entityId} mono />
        </Rows>
      </Section>

      <Section title={t("schedules.view.sections.job")}>
        <Rows>
          <Row label={t("schedules.fields.action")} value={schedule.action} mono />
          <Row
            label={t("common.fields.description")}
            value={schedule.description}
          />
          <Row
            label={t("schedules.fields.timeOfDay")}
            value={schedule.timeOfDay}
          />
          <Row label={t("schedules.fields.timezone")} value={schedule.timezone} />
          <Row
            label={t("schedules.fields.cron")}
            value={schedule.cronExpression}
            mono
          />
        </Rows>
      </Section>

      <Section title={t("schedules.view.sections.timing")}>
        <Rows>
          <Row
            label={t("schedules.fields.startDate")}
            value={
              schedule.startDate
                ? formatDate(new Date(schedule.startDate))
                : null
            }
          />
          <Row
            label={t("schedules.fields.endDate")}
            value={
              schedule.endDate ? formatDate(new Date(schedule.endDate)) : null
            }
          />
          <Row
            label={t("schedules.fields.nextRun")}
            value={dateTime(schedule.nextRunDate)}
          />
          <Row
            label={t("schedules.fields.lastRun")}
            value={dateTime(schedule.lastRunAt)}
          />
        </Rows>
      </Section>

      <Section title={t("schedules.view.sections.runs")}>
        <Rows>
          <Row
            label={t("schedules.fields.executions")}
            value={String(schedule.executionCount ?? 0)}
          />
          <Row
            label={t("schedules.fields.successes")}
            value={String(schedule.successCount ?? 0)}
          />
          <Row
            label={t("schedules.fields.failures")}
            value={String(schedule.failureCount ?? 0)}
          />
          <Row
            label={t("schedules.fields.retries")}
            value={
              schedule.retryOnFailure === false
                ? t("schedules.view.retriesOff")
                : t("schedules.view.retriesOn", {
                    current: String(schedule.currentRetries ?? 0),
                    max: String(schedule.maxRetries ?? 0),
                    minutes: String(schedule.retryDelayMinutes ?? 0),
                  })
            }
          />
        </Rows>
      </Section>

      {schedule.lastErrorMessage ? (
        <Section title={t("schedules.view.sections.error")}>
          <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive">
            {schedule.lastErrorMessage}
          </p>
        </Section>
      ) : null}

      <Section title={t("schedules.view.sections.executions")}>
        {executions.length ? (
          <ul className="divide-y divide-border/60 rounded-lg border border-border/70">
            {executions.map((execution, index) => (
              <ExecutionRow
                key={`${String(execution.executedAt)}-${index}`}
                execution={execution}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("schedules.view.noExecutions")}
          </p>
        )}
      </Section>

      {Object.keys(payload).length > 0 ? (
        <Section title={t("schedules.view.sections.payload")}>
          <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </Section>
      ) : null}
    </div>
  );
}

function ExecutionRow({ execution }: { execution: IScheduleExecution }) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();
  const failed = execution.status === EScheduleExecutionStatus.FAILED;

  return (
    <li className="grid gap-1 px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span>{formatDateTime(new Date(execution.executedAt))}</span>
        <Badge variant={failed ? "destructive" : "secondary"}>
          {failed
            ? t("schedules.executionStatus.failed")
            : t("schedules.executionStatus.success")}
        </Badge>
      </div>
      {execution.errorMessage ? (
        <p className="text-xs break-words text-destructive">
          {execution.errorMessage}
        </p>
      ) : null}
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return (
    <dl className="divide-y divide-border/60 rounded-lg border border-border/70">
      {children}
    </dl>
  );
}

function Row({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-xs break-all sm:leading-5" : "break-words"}>
        {value || t("common.status.dash")}
      </dd>
    </div>
  );
}
