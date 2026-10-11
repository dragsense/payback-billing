/** API resources used by route and action authorization. */
export enum EResource {
  USERS = "users",
  PROFILES = "profiles",
  SETTINGS = "settings",
  BUSINESS = "business",
  SUBSCRIPTIONS = "subscriptions",
  BUSINESS_SUBSCRIPTIONS = "business_subscriptions",
  BUSINESS_INTEGRATIONS = "business_integrations",
  COMPANY = "companies",
  CLIENTS = "clients",
  CLIENT_SUBSCRIPTION_PLANS = "clientSubscriptions",
  CLIENT_SUBSCRIPTIONS = "client_clientSubscriptions",
  CUSTOMIZATION = "customization",
  STAFF = "staff",
  PRODUCTS = "products",
  PURCHASES = "purchases",
  INVENTORY_MOVEMENTS = "inventory_movements",
  SUPPLIERS = "suppliers",
  WAREHOUSES = "warehouses",
  /** The per-business inventory switches. */
  INVENTORY_SETTINGS = "inventory_settings",
  OPENING_STOCKS = "opening_stocks",
  GOODS_RECEIPTS = "goods_receipts",
  PURCHASE_ORDERS = "purchase_orders",
  PURCHASE_RETURNS = "purchase_returns",
  STOCK_TRANSFERS = "stock_transfers",
  STOCK_ADJUSTMENTS = "stock_adjustments",
  STOCK_COUNTS = "stock_counts",
  /** Freight, duty and other charges added to what received goods cost. */
  LANDED_COSTS = "landed_costs",
  /** Serial / IMEI numbers and where each unit is. */
  PRODUCT_SERIALS = "product_serials",
  /** The purchasing and stock reports. */
  INVENTORY_REPORTS = "inventory_reports",
  SUPPLIER_PAYMENTS = "supplier_payments",
  /** What is owed to suppliers: their ledgers and the aging of unpaid invoices. */
  PAYABLES = "payables",
  /** The input tax register. */
  INPUT_TAX = "input_tax",
  BILLINGS = "billings",
  SCHEDULES = "schedules",
  ACTIVITY_LOGS = "activity_logs",
  FILES = "files",
  ROLES = "roles",
  PERMISSIONS = "permissions",
  API_KEYS = "api_keys",
  NOTIFICATIONS = "notifications",
  DASHBOARDS = "dashboards",
}

export enum EPermissionAction {
  CREATE = "create",
  READ = "read",
  UPDATE = "update",
  DELETE = "delete",
  MANAGE = "manage",
}

/**
 * Actions beyond the base five, for buttons that deserve their own grant —
 * recording a payment is not "editing a billing". A resource has one only
 * when its module declares it (`ensureResource(…, { extraActions })`), and
 * `manage` on the resource covers them all.
 *
 * Kept apart from `EPermissionAction` on purpose: that enum is also the type
 * of the `permissions.action` database column, so it cannot grow without a
 * schema change. An extra action lives in the permission's name
 * (`billings:pay`), which is what every permission check reads.
 */
export enum EPermissionExtraAction {
  /** Record a payment against a billing. */
  PAY = "pay",
  /** See what a staff member is paid — salary, payments, slip. */
  VIEW_PAY = "view_pay",
  /** End something for good — a billing, a subscription, a purchase. */
  CANCEL = "cancel",
  REFUND = "refund",
  /** Pause a subscription. */
  SUSPEND = "suspend",
  SEND_EMAIL = "send_email",
  /** File a billing with a tax authority (FBR, PRA, …). */
  SEND_TAX_AUTHORITY = "send_tax_authority",
  ACTIVATE = "activate",
  DEACTIVATE = "deactivate",
  /** Open a business signed in as its admin. */
  IMPERSONATE = "impersonate",
  ADJUST_STOCK = "adjust_stock",
  /**
   * See what stock cost and what a sale earned — stock value, cost of goods
   * sold, gross profit. Without it those figures are not sent at all.
   */
  VIEW_COST = "view_cost",
  /** Take delivery of a purchase. */
  RECEIVE = "receive",
  /** Make a stock document final — from here it can only be cancelled. */
  POST = "post",
  /** Sign off a document that needs a second person — an order, an adjustment. */
  APPROVE = "approve",
}

/** Any action a permission can name: `<resource>:<action>`. */
export type TPermissionAction = EPermissionAction | EPermissionExtraAction;
