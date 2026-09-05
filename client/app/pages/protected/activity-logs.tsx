import { OpsProvider } from "~/ops";
import { activityLogsPageOps } from "~/features/activity-logs";

export function meta() {
  return [{ title: "Activity logs" }];
}

export default function ActivityLogsRoute() {
  return (
    <OpsProvider store={activityLogsPageOps}>
      {({ components }) => components.listActivityLogs}
    </OpsProvider>
  );
}
