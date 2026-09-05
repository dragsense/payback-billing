import { createOps, pickOps, patchOp } from "~/ops";
import { NotificationsList } from "../list/notifications-list";
import { notificationsOpsCore } from "./core";

/** Global notifications — mount in AppShell via OpsProvider (bell). */
export const notificationsOps = createOps({
  id: "notifications",
  scope: "global",
  ops: notificationsOpsCore,
});

/** Full notifications page. */
export const notificationsPageOps = createOps({
  id: "notifications-page",
  scope: "page",
  ops: {
    listNotifications: patchOp(notificationsOpsCore.listNotifications, {
      component: NotificationsList,
      auto: false,
      initialParams: { page: 1, limit: 30 },
    }),
    ...pickOps(notificationsOpsCore, {
      markRead: true,
      markAllRead: true,
      deleteNotification: true,
    }),
  },
});

export { notificationKeys, notificationsOpsCore } from "./core";
