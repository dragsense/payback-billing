import { useParams } from "react-router";
import { OpsProvider } from "~/ops";
import { clientDetailOps } from "~/features/client";

export function meta() {
  return [{ title: "Client" }];
}

export default function ClientDetailPage() {
  const { id = "" } = useParams<{ id: string }>();

  return (
    <OpsProvider
      store={clientDetailOps}
      initialParams={{
        getClient: { id },
        listClientSubscriptionsForClient: {
          clientId: id,
          page: 1,
          limit: 50,
        },
      }}
    >
      {({ components }) => components.getClient}
    </OpsProvider>
  );
}
