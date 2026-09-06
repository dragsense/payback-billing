/** Matches old Payback `EInvoiceDateSegment` (invoice numbering). */
export enum EInvoiceDateSegment {
  NONE = "NONE",
  YYYYMMDD = "YYYYMMDD",
  MMDDYYYY = "MMDDYYYY",
  DDMMYYYY = "DDMMYYYY",
  YYMMDD = "YYMMDD",
  DDMMYY = "DDMMYY",
  YYDDMM = "YYDDMM",
  MMDDYY = "MMDDYY",
}

/** Matches old Payback `EInvoiceSequenceFormat`. */
export enum EInvoiceSequenceFormat {
  PLAIN = "PLAIN",
  ZERO_PADDING = "ZERO_PADDING",
}

/** Customization sections — used by reset-to-default and diffing. */
export enum ECustomizationSection {
  CURRENCY = "currency",
  TIME = "time",
  LIMITS = "limits",
  BUSINESS = "business",
  BILLING = "billing",
  NOTIFICATIONS = "notifications",
  THEME = "theme",
  PORTAL = "portal",
  PRESENTATION = "presentation",
}
