import { timestampSchema } from "../../common/schema";
import { z } from "zod";
import {
  EDateFormat,
  ELanguage,
  ESettingType,
  ETheme,
  ETimeFormat,
} from "./enum";

export const settingRowSchema = z.object({
  id: z.string().uuid(),
  entityId: z.string().min(1),
  key: z.string().min(1).max(100),
  value: z.string(),
  type: z.nativeEnum(ESettingType),
  description: z.string().nullable().optional(),
  isPublic: z.boolean().default(false),
  isEditable: z.boolean().default(true),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** Internal write batch entry for BaseSettingsService.saveSettings. */
export const settingWriteSchema = z.object({
  value: z.unknown(),
  type: z.nativeEnum(ESettingType).optional(),
  description: z.string().optional(),
  clear: z.boolean().optional(),
});

/** PUT /settings/user/:entityId — nested object saved as dot-keys. */
export const saveEntitySettingsSchema = z.record(z.string(), z.unknown());

export const entitySettingsParamsSchema = z.object({
  entityId: z.string().min(1),
});

export const entitySettingKeyParamsSchema = entitySettingsParamsSchema.extend({
  key: z.string().min(1).max(100),
});

export const themeSettingsSchema = z.object({
  theme: z.nativeEnum(ETheme).default(ETheme.SYSTEM),
});

export const timeSettingsSchema = z.object({
  dateFormat: z.nativeEnum(EDateFormat).default(EDateFormat.MMM_DD_YYYY),
  timeFormat: z.nativeEnum(ETimeFormat).default(ETimeFormat.TWELVE_HOUR),
  timezone: z.string().min(1).nullable().default(null),
});

/**
 * In-app notifications are always on — they are the record of what happened —
 * so the only choice a user has is whether they are also pushed to a device.
 */
export const notificationSettingsSchema = z.object({
  pushEnabled: z.boolean().default(true),
});

/**
 * PUT /settings/user/me — any subset of the preferences, nothing else.
 * No defaults here: an omitted key must stay untouched, not be reset.
 * Currency (`/settings/currency`) and invoice numbering (`/settings/invoice`)
 * are business settings with their own endpoints and are refused here.
 */
export const saveUserPreferencesSchema = z
  .object({
    language: z.nativeEnum(ELanguage),
    theme: z.object({ theme: z.nativeEnum(ETheme) }).partial().strict(),
    time: z
      .object({
        dateFormat: z.nativeEnum(EDateFormat),
        timeFormat: z.nativeEnum(ETimeFormat),
        timezone: z.string().min(1).max(100).nullable(),
      })
      .partial()
      .strict(),
    notifications: z
      .object({ pushEnabled: z.boolean() })
      .partial()
      .strict(),
  })
  .partial()
  .strict();

/** User preferences persisted via settings/user/me. */
export const userPreferencesSchema = z.object({
  language: z.preprocess(
    (value) => (value === "ar" ? ELanguage.UR : value),
    z.nativeEnum(ELanguage).default(ELanguage.EN),
  ),
  theme: themeSettingsSchema.default({ theme: ETheme.SYSTEM }),
  time: timeSettingsSchema.default({
    dateFormat: EDateFormat.MMM_DD_YYYY,
    timeFormat: ETimeFormat.TWELVE_HOUR,
    timezone: null,
  }),
  notifications: notificationSettingsSchema.default({ pushEnabled: true }),
});
