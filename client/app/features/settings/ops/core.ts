import {
  DEFAULT_USER_PREFERENCES,
  type IUserPreferences,
  type TSaveEntitySettingsData,
  type TUpdateCurrencySettingsData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { currencySettingsService, settingsService } from "../api";
import { SettingsForm } from "../form/settings-form";
import { parsePreferences } from "../lib/preferences";
import { settingsKeys } from "../query-keys";

export async function fetchPreferences(): Promise<IUserPreferences> {
  try {
    const res = await settingsService.getMe();
    return parsePreferences(res.settings);
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export const settingsOpsCore = {
  settings: {
    kind: "query" as const,
    fetch: fetchPreferences,
    queryKey: () => settingsKeys.me(),
    invalidateKey: settingsKeys.me(),
    component: SettingsForm,
    auto: true,
    queryOptions: { staleTime: 5 * 60_000, retry: false },
  },
  updateSettings: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      settingsService.updateMe(vars as TSaveEntitySettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "settings");
      // `useSettings()` (currency, date format, …) reads this same key app-wide.
      invalidateQueriesKey(settingsKeys.all);
    },
  },
  updateCurrencySettings: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      currencySettingsService.update(vars as TUpdateCurrencySettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "settings");
      invalidateQueriesKey(settingsKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
