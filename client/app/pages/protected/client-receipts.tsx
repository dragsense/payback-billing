import { Button } from "~/components/ui/button";
import { clientReceiptsListOps } from "~/features/client-receipts";
import { useSalesSettings } from "~/features/sales-settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Client receipts" }];
}

export default function ClientReceiptsPage() {
  const { t } = useI18n();
  const { clientReceipts } = useSalesSettings();
  const createOp = useOp(clientReceiptsListOps, "createClientReceipt");

  return (
    <Page
      title={t("clientReceipts.title")}
      description={
        clientReceipts
          ? t("clientReceipts.description")
          : t("clientReceipts.notEnabled")
      }
      actions={
        createOp.allowed && clientReceipts ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("clientReceipts.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={clientReceiptsListOps}>
        {({ components }) => components.listClientReceipts}
      </OpsProvider>
    </Page>
  );
}
