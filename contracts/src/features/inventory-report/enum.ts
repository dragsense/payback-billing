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
  SALES_BY_CUSTOMER = "sales-by-customer",
  SALES_BY_PRODUCT = "sales-by-product",
  SALES_BY_CATEGORY = "sales-by-category",
  /** Invoices not yet paid in full, with how far past due they are. */
  RECEIVABLES = "receivables",
  /** Credit notes — what customers sent back. */
  SALES_RETURNS = "sales-returns",
  // Staff
  STAFF_DIRECTORY = "staff-directory",
  /** What each staff member was paid in the range. */
  STAFF_PAYROLL = "staff-payroll",
  STAFF_PAYMENTS = "staff-payments",
  // Purchasing and stock
  STOCK_VALUATION = "stock-valuation",
  /** Products at or under their reorder level, by the supplier they come from. */
  REORDER = "reorder",
  /** Batches that have expired or are about to. */
  EXPIRY = "expiry",
  /** Stock that has not sold for a while. */
  DEAD_STOCK = "dead-stock",
  PURCHASE_REGISTER = "purchase-register",
  PENDING_ORDERS = "pending-orders",
  RECEIPTS_NOT_INVOICED = "receipts-not-invoiced",
  SUPPLIER_PURCHASES = "supplier-purchases",
  RATE_HISTORY = "rate-history",
  GROSS_PROFIT_BY_PRODUCT = "gross-profit-by-product",
  GROSS_PROFIT_BY_INVOICE = "gross-profit-by-invoice",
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
