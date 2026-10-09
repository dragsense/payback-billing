import { timestampSchema } from "../../common/schema.js";
import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import {
  EDateFormat,
  ELanguage,
  ESettingType,
  ETheme,
  ETimeFormat,
} from "./enum.js";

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

/** PUT /entity-settings/:entityId — nested object saved as dot-keys. */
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

export const notificationSettingsSchema = z.object({
  pushEnabled: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
  bellEnabled: z.boolean().default(true),
});

/** Old Payback `CurrencySettingsDto` — write restricted to business owners. */
export const currencySettingsSchema = z.object({
  defaultCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  currencySymbol: z.string().max(10).default("$"),
});

/**
 * PUT /entity-settings/me — any subset of the preferences, nothing else.
 * No defaults here: an omitted key must stay untouched, not be reset.
 * Whether `currency` is allowed depends on the user's level, checked server-side.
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
    currency: z
      .object({
        defaultCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
        currencySymbol: z.string().trim().min(1).max(10),
      })
      .partial()
      .strict(),
    notifications: z
      .object({
        pushEnabled: z.boolean(),
        inAppEnabled: z.boolean(),
        bellEnabled: z.boolean(),
      })
      .partial()
      .strict(),
  })
  .partial()
  .strict();

/** User preferences persisted via entity-settings/me. */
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
  currency: currencySettingsSchema.default({
    defaultCurrency: ESubscriptionBillingCurrency.USD,
    currencySymbol: "$",
  }),
  notifications: notificationSettingsSchema.default({
    pushEnabled: true,
    inAppEnabled: true,
    bellEnabled: true,
  }),
});
