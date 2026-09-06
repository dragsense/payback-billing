import { EUserLevels } from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import {
  businessDashboardPageOps,
  clientDashboardPageOps,
  platformOwnerDashboardPageOps,
  staffDashboardPageOps,
} from "~/features/dashboard";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function DashboardRoute() {
  const session = useSession();
  const level = session?.user.level;

  if (level === EUserLevels.STAFF) {
    return (
      <OpsProvider store={staffDashboardPageOps}>
        {({ components }) => components.staffDashboard}
      </OpsProvider>
    );
  }

  if (level === EUserLevels.CLIENT) {
    return (
      <OpsProvider store={clientDashboardPageOps}>
        {({ components }) => components.clientDashboard}
      </OpsProvider>
    );
  }

  if (level === EUserLevels.SUPER_ADMIN || level === EUserLevels.ADMIN) {
    return (
      <OpsProvider store={businessDashboardPageOps}>
        {({ components }) => components.businessDashboard}
      </OpsProvider>
    );
  }

  return (
    <OpsProvider store={platformOwnerDashboardPageOps}>
      {({ components }) => components.platformOwnerDashboard}
    </OpsProvider>
  );
}
