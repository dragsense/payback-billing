import { useParams } from "react-router";
import type { IStaff } from "@payback-billing/contracts";
import { staffDetailOps } from "~/features/staff";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Staff" }];
}

export default function StaffDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getStaff = useOp(staffDetailOps, "getStaff");
  const staff =
    getStaff.kind === "query"
      ? (getStaff.data as
          | (IStaff & {
              user?: { firstName?: string; lastName?: string } | null;
            })
          | null
          | undefined)
      : undefined;

  const name = staff?.user
    ? `${staff.user.firstName ?? ""} ${staff.user.lastName ?? ""}`.trim()
    : undefined;

  return (
    <Page title={name || t("staff.detail.title")}>
      <OpsProvider
        store={staffDetailOps}
        initialParams={{
          getStaff: { id },
        }}
      >
        {({ components }) => components.getStaff}
      </OpsProvider>
    </Page>
  );
}
