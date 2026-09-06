import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import { EDateFormat, ETheme, ETimeFormat } from "../settings/enum.js";
import {
  ECustomizationSection,
  EInvoiceDateSegment,
  EInvoiceSequenceFormat,
} from "./enum.js";

/**
 * Old Payback settings sections — preserved field-for-field from
 * `CreateOrUpdateUserSettingsDto` (Payback). Persisted via the existing
 * `settings` EAV table, keyed by the business owner's `userId` (same
 * convention as `entity-settings`), namespaced by section as the key prefix.
 */
export const currencyCustomizationSchema = z.object({
  defaultCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  currencySymbol: z.string().max(10).default("$"),
});

export const timeCustomizationSchema = z.object({
  dateFormat: z.nativeEnum(EDateFormat).default(EDateFormat.MM_DD_YYYY),
  timeFormat: z.nativeEnum(ETimeFormat).default(ETimeFormat.TWELVE_HOUR),
  timezone: z.string().min(1).nullable().default(null),
});

export const limitsCustomizationSchema = z.object({
  maxSessionsPerDay: z.coerce.number().int().min(1).max(50).default(10),
  maxClientsPerSession: z.coerce.number().int().min(1).max(100).default(20),
  maxClientsPerTrainer: z.coerce.number().int().min(1).max(100).default(20),
  maxSessionDuration: z.coerce.number().int().min(15).max(480).default(60),
  slotStepMinutes: z.coerce.number().int().min(5).max(180).default(15),
});

export const businessCustomizationSchema = z.object({
  businessName: z.string().max(255).nullable().default(null),
  businessEmail: z.string().email().nullable().default(null),
  businessPhone: z.string().max(50).nullable().default(null),
  businessAddress: z.string().max(1000).nullable().default(null),
  businessLogo: z.string().url().nullable().default(null),
});

export const billingCustomizationSchema = z.object({
  invoicePrefix: z.string().max(20).nullable().default(null),
  invoicePostfix: z.string().max(20).nullable().default(null),
  invoiceDateSegment: z
    .nativeEnum(EInvoiceDateSegment)
    .default(EInvoiceDateSegment.NONE),
  invoiceSequenceFormat: z
    .nativeEnum(EInvoiceSequenceFormat)
    .default(EInvoiceSequenceFormat.PLAIN),
  invoiceSequenceLength: z.coerce.number().int().min(0).max(10).default(5),
  invoiceSequenceStart: z.coerce.number().int().min(0).default(1),
  invoiceSaperatorEnabled: z.boolean().default(true),
});

export const notificationsCustomizationSchema = z.object({
  emailEnabled: z.boolean().default(true),
  smsEnabled: z.boolean().default(false),
  pushEnabled: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
});

export const themeCustomizationSchema = z.object({
  theme: z.nativeEnum(ETheme).default(ETheme.SYSTEM),
});

/** New for payback-billing — sidebar/nav portal presentation, stored in the EAV. */
export const portalCustomizationSchema = z.object({
  sidebarTitle: z.string().max(255).nullable().default(null),
  sidebarSubtitle: z.string().max(255).nullable().default(null),
  navigationLabels: z.record(z.string(), z.string()).nullable().default(null),
  hiddenNavigationKeys: z.array(z.string()).nullable().default(null),
});

/** Read shape — mirrors `business_themes` (Payback) plus resolved file URLs. */
export const presentationSchema = z.object({
  title: z.string().nullable(),
  logoLightId: z.string().uuid().nullable(),
  logoLightUrl: z.string().nullable(),
  logoDarkId: z.string().uuid().nullable(),
  logoDarkUrl: z.string().nullable(),
  faviconId: z.string().uuid().nullable(),
  faviconUrl: z.string().nullable(),
  primaryColorLight: z.string().nullable(),
  primaryColorDark: z.string().nullable(),
  secondaryColorLight: z.string().nullable(),
  secondaryColorDark: z.string().nullable(),
  fontFamily: z.string().nullable(),
  fontUrl: z.string().nullable(),
});

/** Write shape for `presentation` — targets `business_themes` columns directly. */
export const presentationCustomizationSchema = z.object({
  title: z.string().max(255).nullable().optional(),
  logoLightId: z.string().uuid().nullable().optional(),
  logoDarkId: z.string().uuid().nullable().optional(),
  faviconId: z.string().uuid().nullable().optional(),
  primaryColorLight: z.string().max(50).nullable().optional(),
  primaryColorDark: z.string().max(50).nullable().optional(),
  secondaryColorLight: z.string().max(50).nullable().optional(),
  secondaryColorDark: z.string().max(50).nullable().optional(),
  fontFamily: z.string().max(100).nullable().optional(),
  fontUrl: z.string().max(500).nullable().optional(),
});

/** GET /customization/:businessId — resolved, defaulted, fully typed. */
export const customizationSchema = z.object({
  businessId: z.string().uuid(),
  currency: currencyCustomizationSchema,
  time: timeCustomizationSchema,
  limits: limitsCustomizationSchema,
  business: businessCustomizationSchema,
  billing: billingCustomizationSchema,
  notifications: notificationsCustomizationSchema,
  theme: themeCustomizationSchema,
  portal: portalCustomizationSchema,
  presentation: presentationSchema,
});

/** PATCH /customization/:businessId — every section optional and partial. */
export const updateCustomizationSchema = z.object({
  currency: currencyCustomizationSchema.partial().optional(),
  time: timeCustomizationSchema.partial().optional(),
  limits: limitsCustomizationSchema.partial().optional(),
  business: businessCustomizationSchema.partial().optional(),
  billing: billingCustomizationSchema.partial().optional(),
  notifications: notificationsCustomizationSchema.partial().optional(),
  theme: themeCustomizationSchema.partial().optional(),
  portal: portalCustomizationSchema.partial().optional(),
  presentation: presentationCustomizationSchema.optional(),
});

export const resetCustomizationSectionSchema = z.object({
  section: z.nativeEnum(ECustomizationSection),
});

/**
 * GET /portal-bootstrap — public, unauthenticated. Only presentation-safe
 * fields; never billing/limits/notifications/business contact data.
 */
export const portalBootstrapSchema = z.object({
  businessId: z.string().uuid().nullable(),
  documentTitle: z.string().nullable(),
  sidebarTitle: z.string().nullable(),
  sidebarSubtitle: z.string().nullable(),
  navigationLabels: z.record(z.string(), z.string()).nullable(),
  hiddenNavigationKeys: z.array(z.string()).nullable(),
  theme: z.nativeEnum(ETheme).nullable(),
  logoLightUrl: z.string().nullable(),
  logoDarkUrl: z.string().nullable(),
  faviconUrl: z.string().nullable(),
  primaryColorLight: z.string().nullable(),
  primaryColorDark: z.string().nullable(),
  secondaryColorLight: z.string().nullable(),
  secondaryColorDark: z.string().nullable(),
  fontFamily: z.string().nullable(),
  fontUrl: z.string().nullable(),
});
