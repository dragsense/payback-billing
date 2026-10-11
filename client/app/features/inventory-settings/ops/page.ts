import { createOps } from "~/ops";
import { inventorySettingsOpsCore } from "./core";

export const inventorySettingsPageOps = createOps({
  id: "inventory-settings-page",
  scope: "page",
  ops: inventorySettingsOpsCore,
});
