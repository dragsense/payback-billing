import type {
  INotification,
  IPaginatedNotifications,
} from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function NotificationsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const markReadOp = useOp(store, "markRead");
  const markAllReadOp = useOp(store, "markAllRead");
  const deleteOp = useOp(store, "deleteNotification");
  const page = data as IPaginatedNotifications | undefined;
  const rows = page?.data ?? [];
  const unreadOnly = Boolean(params.unreadOnly);
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("notifications.loadFailed")
        : null;

  return (
    <Page
      title={t("notifications.title")}
      description={t("notifications.description")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={unreadOnly ? "default" : "outline"}
            size="sm"
            onClick={() =>
              setParams({
                ...params,
                page: 1,
                unreadOnly: unreadOnly ? undefined : true,
              })
            }
          >
            {unreadOnly
              ? t("notifications.showAll")
              : t("notifications.unreadOnly")}
          </Button>
          {markAllReadOp.kind === "mutation" && markAllReadOp.allowed ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={markAllReadOp.isPending}
              onClick={() => void markAllReadOp.run({})}
            >
              {t("notifications.markAllRead")}
            </Button>
          ) : null}
        </div>
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("notifications.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        {rows.map((row: INotification) => (
          <CardRow
            key={row.id}
            title={row.title}
            actions={
              <div className="flex items-center gap-1">
                {!row.isRead &&
                markReadOp.kind === "mutation" &&
                markReadOp.allowed ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={markReadOp.isPending}
                    onClick={() => void markReadOp.run({ id: row.id })}
                  >
                    {t("notifications.read")}
                  </Button>
                ) : null}
                {deleteOp.kind === "mutation" && deleteOp.allowed ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={deleteOp.isPending}
                    onClick={() => void deleteOp.run({ id: row.id })}
                  >
                    {t("common.actions.delete")}
                  </Button>
                ) : null}
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">{row.message}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {row.isRead ? t("notifications.read") : t("notifications.unread")}
              {row.createdAt
                ? ` · ${new Date(row.createdAt).toLocaleString(intlLocale)}`
                : ""}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("notifications.empty")}
          </p>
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
