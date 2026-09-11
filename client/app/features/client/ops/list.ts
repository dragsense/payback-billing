import { createOps, pickOps } from "~/ops";
import { clientOpsCore } from "./core";

export const clientsListOps = createOps({
  id: "clients-list",
  scope: "page",
  ops: pickOps(clientOpsCore, [
    "listClients",
    "listClientCompanyProfileOptions",
    "createClient",
    "deleteClient",
    "restoreClient",
  ]),
});
