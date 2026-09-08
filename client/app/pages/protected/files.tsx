import { filesPageOps } from "~/features/files";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Files" }];
}

export default function FilesRoute() {
  const { t } = useI18n();

  return (
    <Page title={t("files.title")} description={t("files.description")}>
      <OpsProvider store={filesPageOps}>
        {({ components }) => components.listFiles}
      </OpsProvider>
    </Page>
  );
}
