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

/** Only PLATFORM_OWNER/ADMIN set their own currency; STAFF/CLIENT omit it entirely. */
export function getDefaultUserPreferences(
  level: EUserLevels,
): Partial<IUserPreferences> {
  const { currency, ...rest } = DEFAULT_USER_PREFERENCES;
  const canSetCurrency =
    level === EUserLevels.PLATFORM_OWNER || level === EUserLevels.ADMIN;

  return canSetCurrency ? { ...rest, currency: { ...currency } } : rest;
}
