import { useState } from "react";
import { useSearchParams } from "react-router";
import { billingsPageOps } from "~/features/billings";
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
  const [showBackups, setShowBackups] = useState(false);
  const createOp = useOp(billingsPageOps, "createBilling");
  const importOp = useOp(billingsPageOps, "importBillingsExcel");
  const backupsOp = useOp(billingsPageOps, "listBillingBackups");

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
          {importOp.allowed ? (
            <Button type="button" variant="outline" onClick={() => importOp.open()}>
              {t("billings.actions.import")}
            </Button>
          ) : null}
          {backupsOp.allowed ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowBackups((prev) => !prev)}
            >
              {showBackups
                ? t("billings.actions.hideBackups")
                : t("billings.actions.backups")}
            </Button>
          ) : null}
        </div>
      }
    >
      <OpsProvider
        store={billingsPageOps}
        initialParams={{ listBillings: { search, page: 1 } }}
      >
        {({ components }) => (
          <div className="space-y-6">
            {showBackups ? components.listBillingBackups : null}
            {components.listBillings}
          </div>
        )}
      </OpsProvider>
    </Page>
  );
}
