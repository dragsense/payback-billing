import {
  DEFAULT_USER_PREFERENCES,
  type IUserPreferences,
  type TSaveEntitySettingsData,
} from "@payback-billing/contracts";
import { refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { settingsService } from "../api";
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
  getSettings: {
    kind: "query" as const,
    fetch: fetchPreferences,
    queryKey: () => settingsKeys.me(),
    invalidateKey: settingsKeys.me(),
    component: SettingsForm,
    auto: false,
    queryOptions: { staleTime: 5 * 60_000, retry: false },
  },
  updateSettings: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      settingsService.updateMe(vars as TSaveEntitySettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getSettings");
    },
  },
} satisfies Record<string, OpConfig>;
