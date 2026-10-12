import { createOps } from "~/ops";
import { salesSettingsOpsCore } from "./core";

export const salesSettingsPageOps = createOps({
  id: "sales-settings-page",
  scope: "page",
  ops: salesSettingsOpsCore,
});
