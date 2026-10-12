import { createOps, pickOps } from "~/ops";
import { clientOpsCore } from "./core";
import { clientCreateOps } from "./bundles";

export const clientsListOps = createOps({
  id: "clients-list",
  scope: "page",
  ops: [
    pickOps(clientOpsCore, [
      "listClients",
      "deleteClient",
      "restoreClient",
      "importClients",
      "backupClients",
      "updateClientType",
      "updateClientAccount",
    ]),
    // The create form, with the owner block and address pickers it mounts.
    clientCreateOps(),
  ],
});
