import type { z } from "zod";
import type { settingRowSchema, userPreferencesSchema } from "./schema";

export interface ISettingRow extends z.infer<typeof settingRowSchema> {}

export interface IEntitySettingsResponse {
  entityId: string;
  settings: Record<string, unknown>;
}

export interface IUserPreferences extends z.infer<typeof userPreferencesSchema> {}
