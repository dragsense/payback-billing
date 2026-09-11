import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  currencySettingsSchema,
  notificationSettingsSchema,
  saveEntitySettingsSchema,
  settingWriteSchema,
  themeSettingsSchema,
  timeSettingsSchema,
  userPreferencesSchema,
} from "./schema.js";

export type TSettingWriteData = z.infer<typeof settingWriteSchema>;
export type TSaveEntitySettingsData = z.infer<typeof saveEntitySettingsSchema>;
export type TThemeSettings = z.infer<typeof themeSettingsSchema>;
export type TTimeSettings = z.infer<typeof timeSettingsSchema>;
export type TCurrencySettings = z.infer<typeof currencySettingsSchema>;
export type TNotificationSettings = z.infer<typeof notificationSettingsSchema>;
export type TUserPreferences = z.infer<typeof userPreferencesSchema>;

export type TSaveEntitySettingsResponse = IMessageResponse & {
  entityId: string;
  settings: Record<string, unknown>;
};

export type TDeleteEntitySettingResponse = IMessageResponse & {
  entityId: string;
  key: string;
};
