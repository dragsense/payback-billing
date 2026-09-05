import type { IUserPreferences } from "../features/settings/interface.js";
import {
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
} from "../features/settings/enum.js";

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
    inAppEnabled: true,
    bellEnabled: true,
  },
};
