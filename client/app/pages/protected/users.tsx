import { useSearchParams } from "react-router";
import { usersListOps } from "~/features/user";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Users" }];
}

export default function UsersPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();

  return (
    <Page title={t("users.list.title")} description={t("users.list.description")}>
      <OpsProvider
        store={usersListOps}
        initialParams={{ listUsers: { search, page: 1 } }}
      >
        {({ components }) => components.listUsers}
      </OpsProvider>
    </Page>
  );
}
