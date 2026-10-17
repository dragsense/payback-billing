import type { z } from "zod";
import type {
  notificationSettingsSchema,
  settingRowSchema,
  themeSettingsSchema,
  timeSettingsSchema,
  userPreferencesSchema,
} from "./schema";

export interface ISettingRow extends z.infer<typeof settingRowSchema> {}

export interface IEntitySettingsResponse {
  entityId: string;
  settings: Record<string, unknown>;
}

export interface IThemeSettings extends z.infer<typeof themeSettingsSchema> {}

export interface ITimeSettings extends z.infer<typeof timeSettingsSchema> {}

export interface INotificationSettings
  extends z.infer<typeof notificationSettingsSchema> {}

export interface IUserPreferences extends z.infer<typeof userPreferencesSchema> {}
