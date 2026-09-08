export { settingsOpsCore, fetchPreferences } from "./core";

import { createOps } from "~/ops";
import { settingsOpsCore } from "./core";

/** Settings page only — prefs live in RQ via useSettingsState (no root OpsProvider). */
export const settingsPageOps = createOps({
  id: "settings-page",
  scope: "page",
  ops: settingsOpsCore,
});
