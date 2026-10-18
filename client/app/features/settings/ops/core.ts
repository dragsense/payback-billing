import {
  DEFAULT_USER_PREFERENCES,
  resolveCurrencySettings,
  type ICurrencySettings,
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
import { CurrencySettingsForm } from "../form/currency-settings-form";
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

export async function fetchCurrencySettings(): Promise<ICurrencySettings> {
  try {
    return resolveCurrencySettings({ ...(await currencySettingsService.getCurrent()) });
  } catch {
    return resolveCurrencySettings(null);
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
} satisfies Record<string, OpConfig>;

/** Currency page — the business's currency, its own query and endpoint. */
export const currencySettingsOpsCore = {
  currencySettings: {
    kind: "query" as const,
    fetch: fetchCurrencySettings,
    queryKey: () => settingsKeys.currency(),
    invalidateKey: settingsKeys.currency(),
    component: CurrencySettingsForm,
    auto: true,
    queryOptions: { staleTime: 5 * 60_000, retry: false },
  },
  updateCurrencySettings: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      currencySettingsService.update(vars as TUpdateCurrencySettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "currencySettings");
      // `useCurrencyFormat()` reads this same key app-wide.
      invalidateQueriesKey(settingsKeys.currency());
    },
  },
} satisfies Record<string, OpConfig>;
