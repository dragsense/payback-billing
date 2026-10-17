export { settingsOpsCore, currencySettingsOpsCore, fetchPreferences, fetchCurrencySettings } from "./core";

import { createOps } from "~/ops";
import { currencySettingsOpsCore, settingsOpsCore } from "./core";

/** Settings page only — prefs live in RQ via useSettingsState (no root OpsProvider). */
export const settingsPageOps = createOps({
  id: "settings-page",
  scope: "page",
  ops: settingsOpsCore,
});

export const currencySettingsPageOps = createOps({
  id: "currency-settings-page",
  scope: "page",
  ops: currencySettingsOpsCore,
});
