import { Button } from "~/components/ui/button";
import { notificationsPageOps } from "~/features/notifications";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Notifications" }];
}

export default function NotificationsRoute() {
  const { t } = useI18n();
  const listOp = useOp(notificationsPageOps, "listNotifications");
  const markAllReadOp = useOp(notificationsPageOps, "markAllRead");
  const params = listOp.kind === "query" ? listOp.params : {};
  const setParams =
    listOp.kind === "query" ? listOp.setParams : () => undefined;
  const unreadOnly = Boolean(params.unreadOnly);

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
      <OpsProvider store={notificationsPageOps}>
        {({ components }) => components.listNotifications}
      </OpsProvider>
    </Page>
  );
}
