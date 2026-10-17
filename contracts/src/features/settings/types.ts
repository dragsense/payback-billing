import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  saveEntitySettingsSchema,
  saveUserPreferencesSchema,
  settingWriteSchema,
} from "./schema";

export type TSettingWriteData = z.infer<typeof settingWriteSchema>;
export type TSaveEntitySettingsData = z.infer<typeof saveEntitySettingsSchema>;
export type TSaveUserPreferencesData = z.infer<
  typeof saveUserPreferencesSchema
>;

export type TSaveEntitySettingsResponse = IMessageResponse & {
  entityId: string;
  settings: Record<string, unknown>;
};

export type TDeleteEntitySettingResponse = IMessageResponse & {
  entityId: string;
  key: string;
};
