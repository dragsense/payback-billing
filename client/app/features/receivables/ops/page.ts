import { createOps } from "~/ops";
import { clientPickerOps } from "~/features/sales-documents";
import { receivableOpsCore } from "./core";

export const receivablesPageOps = createOps({
  id: "receivables-page",
  scope: "page",
  // The clients the aging can be narrowed to.
  ops: [receivableOpsCore, clientPickerOps()],
});
