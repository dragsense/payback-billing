import { Button } from "~/components/ui/button";
import { ImportBackupActions } from "~/features/data-imports";
import { clientsListOps } from "~/features/client";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Clients" }];
}

export default function ClientsPage() {
  const { t } = useI18n();
  const createOp = useOp(clientsListOps, "createClient");

  return (
    <Page
      title={t("clients.title")}
      description={t("clients.description")}
      actions={
        <div className="flex flex-wrap gap-2">
          {createOp.allowed ? (
            <Button type="button" onClick={() => createOp.open()}>
              {t("clients.new")}
            </Button>
          ) : null}
          <ImportBackupActions
            store={clientsListOps}
            importOp="importClients"
            backupOp="backupClients"
          />
        </div>
      }
    >
      <OpsProvider store={clientsListOps}>
        {({ components }) => components.listClients}
      </OpsProvider>
    </Page>
  );
}
