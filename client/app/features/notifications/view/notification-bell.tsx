import { useCallback } from "react";
import { Link } from "react-router";
import { BellIcon } from "lucide-react";
import {
  DEFAULT_USER_PREFERENCES,
  type INotification,
  type IPaginatedNotifications,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { APP_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useNotificationSocket } from "~/hooks/use-notification-socket";
import { useOp, type OpsStore } from "~/ops";
import { useSession } from "~/features/auth";
import { ensureSocketConnected, socketEmit } from "~/lib/socket";
import { cn } from "~/lib/utils";
import { useEffect } from "react";

/**
 * Bell + dropdown for the header. The ops come from the store the caller
 * provides (app shell wraps it in its own OpsProvider), so notifications
 * need no global op pack.
 */
export function NotificationBell({ store }: { store: OpsStore }) {
  const { t } = useI18n();
  const session = useSession();
  const toRoute = useLevelRoute();
  const preferences = DEFAULT_USER_PREFERENCES.notifications;

  const listOp = useOp(store, "listNotifications");
  const unreadOp = useOp(store, "unreadCount");
  const markReadOp = useOp(store, "markRead");
  const markAllReadOp = useOp(store, "markAllRead");

  const notifications: INotification[] =
    listOp.kind === "query"
      ? ((listOp.data as IPaginatedNotifications | undefined)?.data ?? [])
      : [];
  const unreadCount =
    unreadOp.kind === "query"
      ? ((unreadOp.data as { count?: number } | undefined)?.count ?? 0)
      : 0;
  const isLoading = listOp.kind === "query" && listOp.isPending;

  const refresh = useCallback(() => {
    if (listOp.kind === "query") void listOp.refetch();
    if (unreadOp.kind === "query") void unreadOp.refetch();
  }, [listOp, unreadOp]);

  useEffect(() => {
    if (!session?.user?.id) return;
    void ensureSocketConnected()
      .then(() => socketEmit("joinUserRoom", { userId: session.user.id }))
      .catch(() => {
        /* socket optional when server gateway is down */
      });
  }, [session?.user?.id]);

  useNotificationSocket({
    onNotification: refresh,
    onNotificationRead: refresh,
  });

  if (!preferences.bellEnabled) return null;
  if (!preferences.inAppEnabled) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative">
          <BellIcon className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
          <span className="sr-only">{t("notifications.bell.title")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>{t("notifications.bell.title")}</span>
          {unreadCount > 0 && markAllReadOp.kind === "mutation" ? (
            <button
              type="button"
              className="text-xs font-normal text-primary"
              onClick={() => void markAllReadOp.run(undefined)}
            >
              {t("notifications.markAllRead")}
            </button>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoading ? (
          <DropdownMenuItem disabled>{t("notifications.bell.loading")}</DropdownMenuItem>
        ) : notifications.length === 0 ? (
          <DropdownMenuItem disabled>{t("notifications.bell.empty")}</DropdownMenuItem>
        ) : (
          notifications.slice(0, 8).map((item) => (
            <DropdownMenuItem
              key={item.id}
              className={cn(
                "flex cursor-pointer flex-col items-start gap-1 py-2",
                !item.isRead && "bg-muted/40",
              )}
              onClick={() => {
                if (!item.isRead && markReadOp.kind === "mutation") {
                  void markReadOp.run({ id: item.id });
                }
              }}
            >
              <span className="text-sm font-medium">{item.title}</span>
              <span className="line-clamp-2 text-xs text-muted-foreground">
                {item.message}
              </span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={toRoute(APP_ROUTES.NOTIFICATIONS)}>{t("notifications.bell.viewAll")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
