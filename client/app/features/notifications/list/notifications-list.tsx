import type {
  INotification,
  IPaginatedNotifications,
} from "@payback-billing/contracts";
import { CardRow, ListPagination } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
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
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();
  const markReadOp = useOp(store, "markRead");
  const deleteOp = useOp(store, "deleteNotification");
  const page = data as IPaginatedNotifications | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("notifications.loadFailed")
        : null;

  return (
    <>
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
            {/* A file prepared in the background — the link is under the
                API root, and the server only serves it inside the business
                it was made for. */}
            {typeof row.metadata?.downloadPath === "string" ? (
              <a
                href={`${API_BASE_URL}${row.metadata.downloadPath}`}
                className="mt-1 inline-block text-sm font-medium text-primary underline underline-offset-4"
              >
                {t("notifications.download")}
              </a>
            ) : null}
            <p className="mt-1 text-xs text-muted-foreground">
              {row.isRead ? t("notifications.read") : t("notifications.unread")}
              {row.createdAt ? ` · ${formatDateTime(row.createdAt)}` : ""}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("notifications.empty")}
          </p>
        ) : null}
      </div>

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
