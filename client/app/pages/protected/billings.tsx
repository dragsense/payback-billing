import { useSearchParams } from "react-router";
import { BillingImportMenu, billingsPageOps } from "~/features/billings";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Billings" }];
}

export default function BillingsRoute() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();
  const createOp = useOp(billingsPageOps, "createBilling");
  const backupOp = useOp(billingsPageOps, "createBillingBackup");

  return (
    <Page
      title={t("billings.title")}
      description={t("billings.description")}
      actions={
        <div className="flex gap-2">
          {createOp.allowed ? (
            <Button type="button" onClick={() => createOp.open()}>
              {t("billings.new")}
            </Button>
          ) : null}
          <BillingImportMenu store={billingsPageOps} />
          {backupOp.allowed ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => backupOp.open()}
            >
              {t("backups.action")}
            </Button>
          ) : null}
        </div>
      }
    >
      <OpsProvider
        store={billingsPageOps}
        initialParams={{ listBillings: { search, page: 1 } }}
      >
        {({ components }) => components.listBillings}
      </OpsProvider>
    </Page>
  );
}
