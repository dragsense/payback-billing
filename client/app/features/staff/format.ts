import { EStaffPayType } from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

/** i18n key per pay type. */
export const STAFF_PAY_TYPE_KEYS: Record<EStaffPayType, TranslationKey> = {
  [EStaffPayType.FIXED]: "staff.pay.fixed",
  [EStaffPayType.HOURLY]: "staff.pay.hourly",
  [EStaffPayType.ON_DEMAND]: "staff.pay.onDemand",
};

/** i18n key for what the rate (`IStaff.salary`) means under each pay type. */
export const STAFF_RATE_KEYS: Record<EStaffPayType, TranslationKey> = {
  [EStaffPayType.FIXED]: "staff.pay.salary",
  [EStaffPayType.HOURLY]: "staff.pay.hourlyRate",
  [EStaffPayType.ON_DEMAND]: "staff.pay.rate",
};

/**
 * A salary or payment figure. Staff pay has no currency of its own — it is
 * shown in the business's default one, whose symbol the server sends with the
 * staff row (`currencySymbol`).
 */
export function formatAmount(
  value: number,
  symbol = "",
  locale?: string,
): string {
  return `${symbol}${value.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Today as `YYYY-MM-DD`, in the viewer's own timezone. */
export function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** This month as `YYYY-MM`. */
export function currentMonth(): string {
  return todayIsoDate().slice(0, 7);
}
