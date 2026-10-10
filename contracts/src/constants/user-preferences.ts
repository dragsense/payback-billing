import type { IUserPreferences } from "../features/settings/interface.js";
import {
  EInvoiceDateSegment,
  EInvoiceSequenceFormat,
} from "../features/customization/enum.js";
import {
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
} from "../features/settings/enum.js";
import { ESubscriptionBillingCurrency } from "../features/subscription/enum.js";
import { EUserLevels } from "../features/user/enum.js";

/** Default preferences for a new user (`settings.entityId` = user id). */
export const DEFAULT_USER_PREFERENCES: IUserPreferences = {
  language: ELanguage.EN,
  theme: { theme: ETheme.SYSTEM },
  time: {
    dateFormat: EDateFormat.MMM_DD_YYYY,
    timeFormat: ETimeFormat.TWELVE_HOUR,
    timezone: null,
  },
  currency: {
    defaultCurrency: ESubscriptionBillingCurrency.USD,
    currencySymbol: "$",
  },
  // `INV-20261010-00001` — the number generated before these settings existed.
  billing: {
    invoicePrefix: "INV",
    invoicePostfix: "",
    invoiceDateSegment: EInvoiceDateSegment.YYYYMMDD,
    invoiceSequenceFormat: EInvoiceSequenceFormat.ZERO_PADDING,
    invoiceSequenceLength: 5,
    invoiceSequenceStart: 1,
    invoiceSaperatorEnabled: true,
  },
  notifications: {
    pushEnabled: true,
  },
};

/**
 * Currency and invoice-numbering (`billing`) settings belong to whoever issues
 * billings: the platform owner and a business's admin. SUPER_ADMIN/STAFF/CLIENT
 * neither see nor store them — the same rule Payback applied to both blocks.
 */
export function canSetCurrencySettings(level: EUserLevels): boolean {
  return level === EUserLevels.PLATFORM_OWNER || level === EUserLevels.ADMIN;
}

/** Levels that cannot set a currency omit it entirely — see {@link canSetCurrencySettings}. */
export function getDefaultUserPreferences(
  level: EUserLevels,
): Partial<IUserPreferences> {
  const { currency, billing, ...rest } = DEFAULT_USER_PREFERENCES;

  return canSetCurrencySettings(level)
    ? { ...rest, currency: { ...currency }, billing: { ...billing } }
    : rest;
}
