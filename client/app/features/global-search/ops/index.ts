export { globalSearchOpsCore } from "./core";

import { createOps } from "~/ops";
import { globalSearchOpsCore } from "./core";

export const globalSearchOps = createOps({
  id: "global-search",
  scope: "global",
  ops: globalSearchOpsCore,
});
