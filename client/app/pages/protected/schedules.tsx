import { OpsProvider } from "~/ops";
import { schedulesPageOps } from "~/features/schedules";

export function meta() {
  return [{ title: "Schedules" }];
}

export default function SchedulesRoute() {
  return (
    <OpsProvider store={schedulesPageOps}>
      {({ components }) => components.listSchedules}
    </OpsProvider>
  );
}
