export { filesOpsCore } from "./core";

import { createOps } from "~/ops";
import { filesOpsCore } from "./core";

export const filesPageOps = createOps({
  id: "files-page",
  scope: "page",
  ops: filesOpsCore,
});
