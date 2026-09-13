import { lookupsPageOps } from "~/features/lookups";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Lookups" }];
}

export default function LookupsRoute() {
  const { t } = useI18n();

  return (
    <Page title={t("lookups.title")} description={t("lookups.description")}>
      <OpsProvider store={lookupsPageOps}>
        {({ components }) => components.listLookups}
      </OpsProvider>
    </Page>
  );
}
