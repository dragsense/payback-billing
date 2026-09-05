import { OpsProvider } from "~/ops";
import { platformOwnerDashboardPageOps } from "~/features/dashboard";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function DashboardRoute() {
  return (
    <OpsProvider store={platformOwnerDashboardPageOps}>
      {({ components }) => components.platformOwnerDashboard}
    </OpsProvider>
  );
}
