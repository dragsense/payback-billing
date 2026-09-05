export { settingsOpsCore, fetchPreferences } from "./core";

import { createOps, pickOps } from "~/ops";
import { settingsOpsCore } from "./core";

/** Global prefs fetch for SettingsPrefsSync (theme/language). */
export const settingsOps = createOps({
  id: "settings",
  scope: "global",
  ops: pickOps(settingsOpsCore, {
    getSettings: true,
  }),
});

export const settingsPageOps = createOps({
  id: "settings-page",
  scope: "page",
  ops: settingsOpsCore,
});
