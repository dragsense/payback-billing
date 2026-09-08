import { Button } from "~/components/ui/button";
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
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("clients.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={clientsListOps}>
        {({ components }) => components.listClients}
      </OpsProvider>
    </Page>
  );
}
