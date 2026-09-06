import { createOps } from "~/ops";
import { clientOpsCore } from "./core";

export const clientsListOps = createOps({
  id: "clients-list",
  scope: "page",
  ops: clientOpsCore,
});
