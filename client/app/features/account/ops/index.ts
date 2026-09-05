export { accountOpsCore } from "./core";

import { createOps } from "~/ops";
import { accountOpsCore } from "./core";

export const accountPageOps = createOps({
  id: "account-page",
  scope: "page",
  ops: accountOpsCore,
});
