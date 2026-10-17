import type { IUserPreferences } from "../features/settings/interface";
import {
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
} from "../features/settings/enum";
import { EUserLevels } from "../features/user/enum";

/** Default preferences for a new user (`settings.entityId` = user id). */
export const DEFAULT_USER_PREFERENCES: IUserPreferences = {
  language: ELanguage.EN,
  theme: { theme: ETheme.SYSTEM },
  time: {
    dateFormat: EDateFormat.MMM_DD_YYYY,
    timeFormat: ETimeFormat.TWELVE_HOUR,
    timezone: null,
  },
  notifications: {
    pushEnabled: true,
  },
};

/**
 * Currency and invoice-numbering settings belong to whoever issues billings:
 * the platform owner and a business's admin. SUPER_ADMIN/STAFF/CLIENT neither
 * see nor change them — the same rule Payback applied to both blocks.
 */
export function canSetCurrencySettings(level: EUserLevels): boolean {
  return level === EUserLevels.PLATFORM_OWNER || level === EUserLevels.ADMIN;
}
