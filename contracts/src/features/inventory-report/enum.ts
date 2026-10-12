/** Which reports page a report belongs to. */
export enum EReportGroup {
  /** Purchasing and stock — needs inventory switched on. */
  INVENTORY = "inventory",
  /** Sales, read from the billings — there for every business. */
  SALES = "sales",
  /** Staff and what they are paid — for whoever may see pay. */
  STAFF = "staff",
}

/**
 * The reports. The value is the report's URL segment. Stock in hand, the
 * stock ledger, the supplier ledger, the aging and the input tax register are
 * pages of their own, not reports here.
 */
export enum EInventoryReport {
  // Sales
  SALES_REGISTER = "sales-register",
  /** Every client: what they were billed and what they still owe, per currency. */
  CLIENTS_SUMMARY = "clients-summary",
  SALES_BY_CUSTOMER = "sales-by-customer",
  SALES_BY_PRODUCT = "sales-by-product",
  SALES_BY_CATEGORY = "sales-by-category",
  /** Invoices not yet paid in full, with how far past due they are. */
  RECEIVABLES = "receivables",
  /** Credit notes — what customers sent back. */
  SALES_RETURNS = "sales-returns",
  /** Every invoice and credit note with the tax on it — what a sales tax return is filled from. */
  OUTPUT_TAX_REGISTER = "output-tax-register",
  /** Money received from clients, receipt by receipt. */
  RECEIPTS_REGISTER = "receipts-register",
  // Staff
  STAFF_DIRECTORY = "staff-directory",
  /** What each staff member was paid in the range. */
  STAFF_PAYROLL = "staff-payroll",
  STAFF_PAYMENTS = "staff-payments",
  // Purchasing and stock
  /** Every supplier: bought, returned, paid and still owed, per currency. */
  SUPPLIERS_SUMMARY = "suppliers-summary",
  STOCK_VALUATION = "stock-valuation",
  /** Products at or under their reorder level, by the supplier they come from. */
  REORDER = "reorder",
  /** Batches that have expired or are about to. */
  EXPIRY = "expiry",
  /** Stock that has not sold for a while. */
  DEAD_STOCK = "dead-stock",
  PURCHASE_REGISTER = "purchase-register",
  SUPPLIER_PURCHASES = "supplier-purchases",
  RATE_HISTORY = "rate-history",
  GROSS_PROFIT_BY_PRODUCT = "gross-profit-by-product",
  GROSS_PROFIT_BY_INVOICE = "gross-profit-by-invoice",
}

/** Where a report export that is prepared in the background stands. */
export enum EReportExportStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

/** How a report column's values are shown — on screen and in an export. */
export enum EInventoryReportColumnType {
  TEXT = "text",
  /** A plain number: a count, a percentage, days. */
  NUMBER = "number",
  /** A stock quantity, to four places. */
  QUANTITY = "quantity",
  MONEY = "money",
  DATE = "date",
}
