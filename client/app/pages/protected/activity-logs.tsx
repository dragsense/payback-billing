import { Input } from "~/components/ui/input";
import { activityLogsPageOps } from "~/features/activity-logs";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Activity logs" }];
}

export default function ActivityLogsRoute() {
  const { t } = useI18n();
  const listOp = useOp(activityLogsPageOps, "listActivityLogs");
  const params = listOp.kind === "query" ? listOp.params : {};
  const setParams =
    listOp.kind === "query" ? listOp.setParams : () => undefined;

  return (
    <Page
      title={t("activityLogs.title")}
      description={t("activityLogs.description")}
      actions={
        <Input
          className="w-48"
          placeholder={t("activityLogs.searchPlaceholder")}
          defaultValue={
            typeof params.search === "string" ? params.search : ""
          }
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            setParams({
              ...params,
              page: 1,
              search: (e.target as HTMLInputElement).value.trim() || undefined,
            });
          }}
        />
      }
    >
      <OpsProvider store={activityLogsPageOps}>
        {({ components }) => components.listActivityLogs}
      </OpsProvider>
    </Page>
  );
}
