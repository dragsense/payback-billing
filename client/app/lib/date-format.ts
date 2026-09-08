import { EDateFormat, ETimeFormat } from "@payback-billing/contracts";

export type DateFormatPrefs = {
  dateFormat?: EDateFormat;
  timeFormat?: ETimeFormat;
  timezone?: string | null;
};

type DateInput = Date | string | number | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Zone-aware Y/M/D as plain numeric strings (no separators, no locale digits). */
function datePart(
  date: Date,
  timezone: string | undefined,
  type: "year" | "month" | "day",
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  return parts.find((p) => p.type === type)?.value ?? "";
}

function monthShort(date: Date, timezone: string | undefined, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: timezone, month: "short" }).format(date);
}

/** Render a date per the user's `dateFormat`/`timezone` preference — settings are the source of truth, not the UI language. */
export function formatDate(
  value: DateInput,
  prefs: DateFormatPrefs = {},
  locale = "en-US",
): string {
  const date = toDate(value);
  if (!date) return "";
  const tz = prefs.timezone ?? undefined;
  const yyyy = datePart(date, tz, "year");
  const mm = datePart(date, tz, "month").padStart(2, "0");
  const dd = datePart(date, tz, "day").padStart(2, "0");

  switch (prefs.dateFormat) {
    case EDateFormat.DD_MM_YYYY:
      return `${dd}/${mm}/${yyyy}`;
    case EDateFormat.YYYY_MM_DD:
      return `${yyyy}-${mm}-${dd}`;
    case EDateFormat.DD_MMM_YYYY:
      return `${dd} ${monthShort(date, tz, locale)} ${yyyy}`;
    case EDateFormat.MMM_DD_YYYY:
      return `${monthShort(date, tz, locale)} ${dd}, ${yyyy}`;
    case EDateFormat.MM_DD_YYYY:
    default:
      return `${mm}/${dd}/${yyyy}`;
  }
}

/** Render a time per the user's `timeFormat`/`timezone` preference. */
export function formatTime(
  value: DateInput,
  prefs: DateFormatPrefs = {},
  locale = "en-US",
): string {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(locale, {
    timeZone: prefs.timezone ?? undefined,
    hour: "numeric",
    minute: "2-digit",
    hour12: prefs.timeFormat !== ETimeFormat.TWENTY_FOUR_HOUR,
  }).format(date);
}

/** Render date + time together, joined per the user's preferences. */
export function formatDateTime(
  value: DateInput,
  prefs: DateFormatPrefs = {},
  locale = "en-US",
): string {
  const date = toDate(value);
  if (!date) return "";
  const d = formatDate(date, prefs, locale);
  const t = formatTime(date, prefs, locale);
  return d && t ? `${d}, ${t}` : d || t;
}
