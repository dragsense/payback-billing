import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { rolesListOps } from "~/features/roles";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Roles" }];
}

export default function RolesPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();
  const createOp = useOp(rolesListOps, "createRole");

  return (
    <Page
      title={t("roles.title")}
      description={t("roles.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("roles.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider
        store={rolesListOps}
        initialParams={{ listRoles: { search, page: 1 } }}
      >
        {({ components }) => components.listRoles}
      </OpsProvider>
    </Page>
  );
}
