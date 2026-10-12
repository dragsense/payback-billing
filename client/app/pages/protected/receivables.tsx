import { receivablesPageOps } from "~/features/receivables";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Receivables" }];
}

export default function ReceivablesPage() {
  const { t } = useI18n();

  return (
    <Page
      title={t("receivables.title")}
      description={t("receivables.description")}
    >
      <OpsProvider store={receivablesPageOps}>
        {({ components }) => components.getReceivablesAging}
      </OpsProvider>
    </Page>
  );
}
