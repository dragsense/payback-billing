import {
  DEFAULT_USER_PREFERENCES,
  userPreferencesSchema,
  type IUserPreferences,
} from "@payback-billing/contracts";

export function parsePreferences(raw: unknown): IUserPreferences {
  const parsed = userPreferencesSchema.safeParse({
    ...DEFAULT_USER_PREFERENCES,
    ...(raw && typeof raw === "object" ? raw : {}),
  });
  return parsed.success ? parsed.data : DEFAULT_USER_PREFERENCES;
}

export function resolvePreferences(data: unknown): IUserPreferences {
  if (!data) return DEFAULT_USER_PREFERENCES;
  return parsePreferences(data);
}

export function mergePreferences(
  current: IUserPreferences,
  patch: Partial<IUserPreferences>,
): IUserPreferences {
  return parsePreferences({
    ...current,
    ...patch,
    theme: { ...current.theme, ...patch.theme },
    time: { ...current.time, ...patch.time },
    currency: { ...current.currency, ...patch.currency },
    notifications: { ...current.notifications, ...patch.notifications },
  });
}
