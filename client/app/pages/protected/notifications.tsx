import { OpsProvider } from "~/ops";
import { notificationsPageOps } from "~/features/notifications";

export function meta() {
  return [{ title: "Notifications" }];
}

export default function NotificationsRoute() {
  return (
    <OpsProvider store={notificationsPageOps}>
      {({ components }) => components.listNotifications}
    </OpsProvider>
  );
}
