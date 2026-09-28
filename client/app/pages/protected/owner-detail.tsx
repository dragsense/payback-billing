import { useParams } from "react-router";
import type { IUser } from "@payback-billing/contracts";
import { ownerDetailOps } from "~/features/user/ops/detail";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Owner" }];
}

export default function OwnerDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getUser = useOp(ownerDetailOps, "getUser");
  const user =
    getUser.kind === "query"
      ? (getUser.data as IUser | null | undefined)
      : undefined;

  const name = user
    ? [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email
    : t("users.detail.title");

  return (
    <Page title={name} description={user?.email}>
      <OpsProvider
        store={ownerDetailOps}
        initialParams={{
          getUser: { id },
          getUserProfile: { userId: id },
          listApiKeys: { userId: id, page: 1, limit: 50 },
        }}
      >
        {({ components }) => components.getUser}
      </OpsProvider>
    </Page>
  );
}
