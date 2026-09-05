export { billingsOpsCore } from "./core";

import { createOps } from "~/ops";
import { billingsOpsCore } from "./core";

export const billingsPageOps = createOps({
  id: "billings-page",
  scope: "page",
  ops: billingsOpsCore,
});
