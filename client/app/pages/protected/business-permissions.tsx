import { businessPermissionsPageOps } from "~/features/business-permissions";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Business permissions" }];
}

export default function BusinessPermissionsPage() {
  const { t } = useI18n();

  return (
    <Page
      title={t("businessPermissions.title")}
      description={t("businessPermissions.description")}
    >
      <OpsProvider store={businessPermissionsPageOps}>
        {({ components }) => components.listBusinessPermissions}
      </OpsProvider>
    </Page>
  );
}
