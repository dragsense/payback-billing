import type { IUserPreferences } from "../features/settings/interface.js";
import {
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
} from "../features/settings/enum.js";
import { ESubscriptionBillingCurrency } from "../features/subscription/enum.js";
import { EUserLevels } from "../features/user/enum.js";

/** Default preferences for a new user (`settings.entityId` = user id). */
export const DEFAULT_USER_PREFERENCES: IUserPreferences = {
  language: ELanguage.EN,
  theme: { theme: ETheme.SYSTEM },
  time: {
    dateFormat: EDateFormat.MMM_DD_YYYY,
    timeFormat: ETimeFormat.TWELVE_HOUR,
    timezone: null,
  },
  currency: {
    defaultCurrency: ESubscriptionBillingCurrency.USD,
    currencySymbol: "$",
  },
  notifications: {
    pushEnabled: true,
    inAppEnabled: true,
    bellEnabled: true,
  },
};

/**
 * Currency settings belong to whoever issues billings: the platform owner and
 * a business's admin. SUPER_ADMIN/STAFF/CLIENT neither see nor store them.
 */
export function canSetCurrencySettings(level: EUserLevels): boolean {
  return level === EUserLevels.PLATFORM_OWNER || level === EUserLevels.ADMIN;
}

/** Levels that cannot set a currency omit it entirely — see {@link canSetCurrencySettings}. */
export function getDefaultUserPreferences(
  level: EUserLevels,
): Partial<IUserPreferences> {
  const { currency, ...rest } = DEFAULT_USER_PREFERENCES;

  return canSetCurrencySettings(level)
    ? { ...rest, currency: { ...currency } }
    : rest;
}
