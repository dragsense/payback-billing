import { useParams } from "react-router";
import { clientDetailOps } from "~/features/client";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";
import type { IClient } from "@payback-billing/contracts";

export function meta() {
  return [{ title: "Client" }];
}

export default function ClientDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getClient = useOp(clientDetailOps, "getClient");
  const client =
    getClient.kind === "query"
      ? (getClient.data as IClient | null | undefined)
      : undefined;
  const name = client?.user
    ? `${client.user.firstName ?? ""} ${client.user.lastName ?? ""}`.trim()
    : "";

  const title = name || client?.user?.email || t("clients.detail.title");
  const description = client ? client.user?.email : undefined;

  return (
    <Page title={title} description={description}>
      <OpsProvider
        store={clientDetailOps}
        initialParams={{
          getClient: { id },
          // From the route, so the first fetch is already this client's
          // companies — never the ones cached from the previous page.
          getClientCompanies: { clientId: id },
          listClientSubscriptionsForClient: {
            clientId: id,
            page: 1,
            limit: 50,
          },
        }}
      >
        {({ components }) => components.getClient}
      </OpsProvider>
    </Page>
  );
}
