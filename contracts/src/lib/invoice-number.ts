/**
 * Builds an invoice number from the billing settings — ported from Payback's
 * `shared/lib/invoice-number.utils.ts`, so numbers keep the shape businesses
 * already configured there.
 *
 *   [prefix][sep][date segment][sep][sequence][sep][postfix]
 *
 * The sequence is `invoiceSequenceStart + <invoices already raised>`; the
 * caller walks it forward when a number is taken. Returns `""` when the
 * settings ask for neither a date segment nor a sequence, which the caller
 * treats as "no format configured".
 */

/** Mirrors `EInvoiceDateSegment` — kept as strings so this file has no imports. */
type TDateSegment =
  | "NONE"
  | "YYYYMMDD"
  | "MMDDYYYY"
  | "DDMMYYYY"
  | "YYMMDD"
  | "DDMMYY"
  | "YYDDMM"
  | "MMDDYY";

export interface IInvoiceNumberSettings {
  invoicePrefix?: string | null;
  invoicePostfix?: string | null;
  invoiceDateSegment?: TDateSegment | string | null;
  /** `PLAIN` or `ZERO_PADDING`. */
  invoiceSequenceFormat?: string | null;
  invoiceSequenceLength?: number | null;
  invoiceSequenceStart?: number | null;
  /** Payback's spelling, kept because it is the stored settings key. */
  invoiceSaperatorEnabled?: boolean | null;
}

function formatDatePart(segment: string, date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const yy = String(y % 100).padStart(2, "0");

  switch (segment) {
    case "YYYYMMDD":
      return `${y}${m}${d}`;
    case "MMDDYYYY":
      return `${m}${d}${y}`;
    case "DDMMYYYY":
      return `${d}${m}${y}`;
    case "YYMMDD":
      return `${yy}${m}${d}`;
    case "DDMMYY":
      return `${d}${m}${yy}`;
    case "YYDDMM":
      return `${yy}${d}${m}`;
    case "MMDDYY":
      return `${m}${d}${yy}`;
    default:
      return "";
  }
}

function formatSequencePart(
  format: string,
  length: number,
  start: number,
  totalInvoices: number,
): string {
  const value = String(start + totalInvoices);
  switch (format) {
    case "PLAIN":
      return value;
    case "ZERO_PADDING":
      return value.padStart(length, "0");
    default:
      return "";
  }
}

export function buildInvoiceNumber(
  settings: IInvoiceNumberSettings,
  totalInvoices: number,
  date: Date = new Date(),
): string {
  const segment = settings.invoiceDateSegment || "NONE";
  const format = settings.invoiceSequenceFormat || "";
  if (segment === "NONE" && !format) return "";

  const separator = settings.invoiceSaperatorEnabled ? "-" : "";
  const prefix = settings.invoicePrefix?.trim() ?? "";
  const postfix = settings.invoicePostfix?.trim() ?? "";
  const datePart = formatDatePart(segment, date);
  const sequencePart = format
    ? formatSequencePart(
        format,
        Number(settings.invoiceSequenceLength ?? 0) || 0,
        Number(settings.invoiceSequenceStart ?? 0) || 0,
        totalInvoices,
      )
    : "";

  return [
    prefix ? prefix + separator : "",
    datePart ? datePart + (sequencePart ? separator : "") : "",
    sequencePart,
    postfix ? separator + postfix : "",
  ].join("");
}
