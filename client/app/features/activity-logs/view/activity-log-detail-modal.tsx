import type { ReactNode } from "react";
import type { IActivityLog } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { ACTIVITY_STATUS_VARIANT, formatActivityType } from "../labels";

/**
 * `getActivityLog` op component — opened with `open({ id })`, fetches
 * `GET /activity-logs/:id` and shows everything recorded for that entry.
 */
export function ActivityLogDetailModal({
  isOpen,
  close,
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t } = useI18n();

  if (!isOpen) return null;

  const log = data as IActivityLog | null | undefined;

  return (
    <Modal
      open={isOpen}
      title={t("activityLogs.view.title")}
      description={log?.description}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("activityLogs.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      {isPending && !log ? (
        <p className="text-sm text-muted-foreground">
          {t("common.status.loading")}
        </p>
      ) : log ? (
        <ActivityLogDetailBody log={log} />
      ) : null}
    </Modal>
  );
}

function ActivityLogDetailBody({ log }: { log: IActivityLog }) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();

  const metadata = log.metadata ?? {};
  const { durationMs, bodyKeys, userId, businessId, module, ...extra } = metadata;
  const user = log.createdBy;
  const actorId = log.createdByUserId ?? userId ?? null;
  const userName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.email;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{formatActivityType(log.type)}</Badge>
        <Badge variant={ACTIVITY_STATUS_VARIANT[log.status] ?? "outline"}>
          {t(`activityLogs.status.${log.status}`)}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {formatDateTime(new Date(log.createdAt))}
        </span>
      </div>

      <Section title={t("activityLogs.view.sections.user")}>
        {user ? (
          <Rows>
            <Row label={t("activityLogs.fields.user")} value={userName} />
            <Row label={t("common.fields.email")} value={user.email} />
            <Row label="ID" value={user.id} mono />
          </Rows>
        ) : (
          <p className="text-sm text-muted-foreground">
            {actorId
              ? t("activityLogs.view.unknownUser", { id: actorId })
              : t("activityLogs.view.system")}
          </p>
        )}
      </Section>

      <Section title={t("activityLogs.view.sections.request")}>
        <Rows>
          <Row label={t("activityLogs.view.method")} value={log.method} mono />
          <Row label={t("activityLogs.view.endpoint")} value={log.endpoint} mono />
          <Row
            label={t("activityLogs.view.statusCode")}
            value={log.statusCode != null ? String(log.statusCode) : null}
          />
          <Row
            label={t("activityLogs.view.duration")}
            value={typeof durationMs === "number" ? `${durationMs} ms` : null}
          />
          <Row label={t("activityLogs.view.module")} value={module} />
        </Rows>
      </Section>

      <Section title={t("activityLogs.view.sections.body")}>
        {bodyKeys?.length ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {bodyKeys.map((key) => (
                <code
                  key={key}
                  className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs"
                >
                  {key}
                </code>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("activityLogs.view.bodyNote")}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("activityLogs.view.noBody")}
          </p>
        )}
      </Section>

      {log.errorMessage ? (
        <Section title={t("activityLogs.view.sections.error")}>
          <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive">
            {log.errorMessage}
          </p>
        </Section>
      ) : null}

      <Section title={t("activityLogs.view.sections.client")}>
        <Rows>
          <Row label={t("activityLogs.fields.ip")} value={log.ipAddress} mono />
          <Row label={t("activityLogs.view.userAgent")} value={log.userAgent} />
        </Rows>
      </Section>

      <Section title={t("activityLogs.view.sections.context")}>
        <Rows>
          <Row label={t("activityLogs.fields.business")} value={businessId} mono />
          <Row label={t("activityLogs.view.tenant")} value={log.tenantId} mono />
          <Row label={t("activityLogs.view.logId")} value={log.id} mono />
        </Rows>
      </Section>

      {Object.keys(extra).length > 0 ? (
        <Section title={t("activityLogs.view.sections.raw")}>
          <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
            {JSON.stringify(extra, null, 2)}
          </pre>
        </Section>
      ) : null}
    </div>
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
