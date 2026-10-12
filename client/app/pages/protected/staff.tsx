import { ChartColumn } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { staffListOps } from "~/features/staff";
import { APP_ROUTES, ROUTE_ACCESS } from "~/config";
import { useI18n } from "~/hooks";
import { useSession } from "~/features/auth";
import { useLevelRoute } from "~/lib/level-route";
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
  const toRoute = useLevelRoute();
  const session = useSession();
  // The staff reports are the admin's — the button follows the page's access.
  const mayReport =
    session != null &&
    (ROUTE_ACCESS.STAFF_REPORTS as readonly number[]).includes(
      session.user.level,
    );

  return (
    <Page
      title={t("staff.title")}
      description={t("staff.description")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {mayReport ? (
            <Button asChild type="button" variant="outline">
              <Link to={toRoute(APP_ROUTES.STAFF_REPORTS)}>
                <ChartColumn className="size-4" />
                {t("nav.items.staffReports")}
              </Link>
            </Button>
          ) : null}
          {createOp.allowed ? (
            <Button type="button" onClick={() => createOp.open()}>
              {t("staff.new")}
            </Button>
          ) : null}
        </div>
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
