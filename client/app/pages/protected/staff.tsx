import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { staffListOps } from "~/features/staff";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Staff" }];
}

export default function StaffPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();
  const createOp = useOp(staffListOps, "createStaff");

  return (
    <Page
      title={t("staff.title")}
      description={t("staff.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("staff.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider
        store={staffListOps}
        initialParams={{ listStaff: { search, page: 1 } }}
      >
        {({ components }) => components.listStaff}
      </OpsProvider>
    </Page>
  );
}
