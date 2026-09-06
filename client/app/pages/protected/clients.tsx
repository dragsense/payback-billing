import { OpsProvider } from "~/ops";
import { clientsListOps } from "~/features/client";

export function meta() {
  return [{ title: "Clients" }];
}

export default function ClientsPage() {
  return (
    <OpsProvider store={clientsListOps}>
      {({ components }) => components.listClients}
    </OpsProvider>
  );
}
