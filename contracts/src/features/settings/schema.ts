import { timestampSchema } from "../../common/schema.js";
import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import {
  EInvoiceDateSegment,
  EInvoiceSequenceFormat,
} from "../customization/enum.js";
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

/**
 * In-app notifications are always on — they are the record of what happened —
 * so the only choice a user has is whether they are also pushed to a device.
 */
export const notificationSettingsSchema = z.object({
  pushEnabled: z.boolean().default(true),
});

/** Old Payback `CurrencySettingsDto` — write restricted to business owners. */
export const currencySettingsSchema = z.object({
  defaultCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  currencySymbol: z.string().max(10).default("$"),
});

/** Stored booleans arrive as `"true"` / `"false"` when read straight from rows. */
const booleanish = (fallback: boolean) =>
  z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().default(fallback),
  );

/**
 * Invoice numbering — Payback's `BillingSettingsDto`, stored under the same
 * `billing.*` keys so settings migrated from Payback are read as they are
 * (including its spelling of `invoiceSaperatorEnabled`).
 *
 * A number is `[prefix][sep][date][sep][sequence][sep][postfix]`; see
 * `buildInvoiceNumber`. The defaults reproduce the number this project
 * generated before the settings existed — `INV-20261010-00001` — so nothing
 * changes for a business until it changes them. Set by the business admin (and
 * the platform owner, for the platform's own invoices), like currency.
 */
export const billingSettingsSchema = z.object({
  invoicePrefix: z.string().trim().max(20).default("INV"),
  invoicePostfix: z.string().trim().max(20).default(""),
  invoiceDateSegment: z
    .nativeEnum(EInvoiceDateSegment)
    .default(EInvoiceDateSegment.YYYYMMDD),
  invoiceSequenceFormat: z
    .nativeEnum(EInvoiceSequenceFormat)
    .default(EInvoiceSequenceFormat.ZERO_PADDING),
  invoiceSequenceLength: z.coerce.number().int().min(0).max(12).default(5),
  invoiceSequenceStart: z.coerce.number().int().min(0).default(1),
  invoiceSaperatorEnabled: booleanish(true),
});

/**
 * What a missing key meant in Payback, which had no defaults of its own: no
 * prefix or postfix, no separator, an unpadded sequence starting at zero.
 */
const PAYBACK_BILLING_BLANKS = {
  invoicePrefix: "",
  invoicePostfix: "",
  invoiceDateSegment: EInvoiceDateSegment.NONE,
  invoiceSequenceFormat: EInvoiceSequenceFormat.PLAIN,
  invoiceSequenceLength: 0,
  invoiceSequenceStart: 0,
  invoiceSaperatorEnabled: false,
};

/**
 * Stored `billing.*` settings as the complete block the app works with.
 *
 * Two cases, deliberately different:
 *  - **nothing stored** — a business that never touched the settings gets the
 *    schema defaults (`INV-20261010-00001`);
 *  - **something stored** — settings carried over from Payback are often
 *    partial, and there a missing key meant "off", not "the new default". The
 *    gaps are filled the way Payback read them, so a migrated business keeps
 *    numbering its invoices exactly as before.
 *
 * Used wherever stored settings are read — numbering an invoice and showing
 * the settings form — so the form always shows what will actually be applied.
 */
export function resolveBillingSettings(
  stored: Record<string, unknown> | null | undefined,
): z.infer<typeof billingSettingsSchema> {
  const defaults = billingSettingsSchema.parse({});
  if (!stored || Object.keys(stored).length === 0) return defaults;
  const parsed = billingSettingsSchema.safeParse({
    ...PAYBACK_BILLING_BLANKS,
    ...stored,
  });
  return parsed.success ? parsed.data : defaults;
}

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
    billing: z
      .object({
        invoicePrefix: z.string().trim().max(20),
        invoicePostfix: z.string().trim().max(20),
        invoiceDateSegment: z.nativeEnum(EInvoiceDateSegment),
        invoiceSequenceFormat: z.nativeEnum(EInvoiceSequenceFormat),
        invoiceSequenceLength: z.coerce.number().int().min(0).max(12),
        invoiceSequenceStart: z.coerce.number().int().min(0),
        invoiceSaperatorEnabled: z.boolean(),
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
  billing: billingSettingsSchema.default({}),
  notifications: notificationSettingsSchema.default({ pushEnabled: true }),
});
