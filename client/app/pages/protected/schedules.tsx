import { schedulesPageOps } from "~/features/schedules";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Schedules" }];
}

export default function SchedulesRoute() {
  const { t } = useI18n();

  return (
    <Page title={t("schedules.title")} description={t("schedules.description")}>
      <OpsProvider store={schedulesPageOps}>
        {({ components }) => components.listSchedules}
      </OpsProvider>
    </Page>
  );
}
