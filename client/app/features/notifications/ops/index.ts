import { createOps, pickOps, patchOp } from "~/ops";
import { NotificationsList } from "../list/notifications-list";
import { notificationsOpsCore } from "./core";

/**
 * The header bell's own pack — page-scoped, mounted by the OpsProvider that
 * wraps <NotificationBell/> in the app shell. Nothing else reads it, so there
 * is no reason for a global store.
 */
export const notificationsBellOps = createOps({
  id: "notifications-bell",
  scope: "page",
  ops: [
    {
      listNotifications: patchOp(notificationsOpsCore.listNotifications, {
        auto: true,
        initialParams: { page: 1, limit: 20 },
      }),
      unreadCount: patchOp(notificationsOpsCore.unreadCount, { auto: true }),
    },
    pickOps(notificationsOpsCore, { markRead: true, markAllRead: true }),
  ],
});

/** Full notifications page. */
export const notificationsPageOps = createOps({
  id: "notifications-page",
  scope: "page",
  ops: [
    {
      listNotifications: patchOp(notificationsOpsCore.listNotifications, {
        component: NotificationsList,
        auto: false,
        initialParams: { page: 1, limit: 30 },
      }),
    },
    pickOps(notificationsOpsCore, {
      markRead: true,
      markAllRead: true,
      deleteNotification: true,
    }),
  ],
});

export { notificationsOpsCore } from "./core";
export { notificationKeys } from "../query-keys";
