import { payablesPageOps } from "~/features/payables";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Payables" }];
}

export default function PayablesPage() {
  const { t } = useI18n();

  return (
    <Page title={t("payables.title")} description={t("payables.description")}>
      <OpsProvider store={payablesPageOps}>
        {({ components }) => components.getPayablesAging}
      </OpsProvider>
    </Page>
  );
}
