/**
 * Single source of truth for URLs.
 * Never hardcode a path in a component — import from here.
 *
 * Relative import only: `routes.ts` is loaded by vite-node without the `~` alias.
 */

import { ESubscriptionFeatures, EUserLevels } from "@payback-billing/contracts";
import type { TranslationKey } from "../locales";

export const ROOT_ROUTE = "/" as const;

/** URL segment each role's routes live under, e.g. `/platform-owner/dashboard`. */
export const LEVEL_SEGMENTS: Record<EUserLevels, string> = {
  [EUserLevels.PLATFORM_OWNER]: "platform-owner",
  [EUserLevels.SUPER_ADMIN]: "owner",
  [EUserLevels.ADMIN]: "admin",
  [EUserLevels.STAFF]: "staff",
  [EUserLevels.CLIENT]: "client",
};
export const LEVEL_SEGMENT_VALUES: string[] = Object.values(LEVEL_SEGMENTS);

/** Reachable without a session. Login lives at `/`. */
export const PUBLIC_ROUTES = {
  LOGIN: ROOT_ROUTE,
  EMAIL_LOGIN: "/email-login",
  VERIFY_OTP: "/verify-otp",
  /** Second step of a sign-in (authenticator app, email code or backup code). */
  TWO_FACTOR: "/two-factor",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  /** "Open business" new-tab landing — mirrors server `IMPERSONATE_PAGE_PATH`. */
  IMPERSONATE: "/auth/impersonate",
} as const;
export type PublicRoute = (typeof PUBLIC_ROUTES)[keyof typeof PUBLIC_ROUTES];

/** Behind the app shell (session required). */
export const APP_ROUTES = {
  /** Redirects to the signed-in user's own dashboard below — never rendered directly. */
  DASHBOARD: "/dashboard",
  /** @deprecated use DASHBOARD */
  HOME: "/dashboard",
  BUSINESSES: "/businesses",
  BUSINESS_DETAIL: "/businesses/:id",
  /** A person — the owner of a business, or a client's portal account. */
  USER_DETAIL: "/users/:id",
  /** Every company — the sellers and buyers on invoices. */
  COMPANIES: "/companies",
  /** A company — the seller or buyer on invoices. */
  COMPANY_DETAIL: "/companies/:id",
  /** Every user account. */
  USERS: "/users",
  CLIENTS: "/clients",
  CLIENT_DETAIL: "/clients/:id",
  STAFF: "/staff",
  STAFF_DETAIL: "/staff/:id",
  ROLES: "/roles",
  SUBSCRIPTIONS: "/subscriptions",
  PRODUCTS: "/products",
  SUPPLIERS: "/suppliers",
  OPENING_STOCKS: "/opening-stocks",
  PURCHASE_RETURNS: "/purchase-returns",
  STOCK_ADJUSTMENTS: "/stock-adjustments",
  REPORTS: "/reports",
  SALES_REPORTS: "/sales-reports",
  STAFF_REPORTS: "/staff-reports",
  PURCHASES: "/purchases",
  SUPPLIER_PAYMENTS: "/supplier-payments",
  PAYABLES: "/payables",
  INPUT_TAX_REGISTER: "/input-tax-register",
  STOCK_IN_HAND: "/stock-in-hand",
  STOCK_LEDGER: "/stock-ledger",
  INVENTORY_SETTINGS: "/inventory-settings",
  LOOKUPS: "/lookups",
  BUSINESS_PERMISSIONS: "/business-permissions",
  BILLINGS: "/billings",
  BILLING_DETAIL: "/billings/:id",
  /** What clients owe: the aging, and each client's ledger. */
  RECEIVABLES: "/receivables",
  CLIENT_RECEIPTS: "/client-receipts",
  SALES_RETURNS: "/sales-returns",
  SALES_SETTINGS: "/sales-settings",
  /** Cash and bank accounts, and the book of each. */
  CASH_ACCOUNTS: "/cash-accounts",
  /** Default currency and symbol for billing amounts. */
  CURRENCY_SETTINGS: "/currency-settings",
  TICKETS: "/tickets",
  TICKET_DETAIL: "/tickets/:id",
  /** Website leads from the public "get access" form. */
  CONTACTS: "/contacts",
  SCHEDULES: "/schedules",
  ACTIVITY_LOGS: "/activity-logs",
  FILES: "/files",
  API_DOCS: "/api-docs",
  NOTIFICATIONS: "/notifications",
  ACCOUNT: "/account",
  SETTINGS: "/settings",
} as const;
export type AppRoute = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];

export const COMMON_ROUTES = {
  UNAUTHORIZED: "/unauthorized",
  NOT_FOUND: "*",
} as const;

/** Page title keys by path — document title / shell header / breadcrumbs. */
export const ROUTE_TITLE_KEYS: Record<string, TranslationKey> = {
  [PUBLIC_ROUTES.LOGIN]: "routes.login",
  [PUBLIC_ROUTES.EMAIL_LOGIN]: "routes.emailLogin",
  [PUBLIC_ROUTES.VERIFY_OTP]: "routes.verifyOtp",
  [PUBLIC_ROUTES.TWO_FACTOR]: "routes.twoFactor",
  [PUBLIC_ROUTES.FORGOT_PASSWORD]: "routes.forgotPassword",
  [PUBLIC_ROUTES.RESET_PASSWORD]: "routes.resetPassword",
  [APP_ROUTES.DASHBOARD]: "routes.dashboard",
  [APP_ROUTES.BUSINESSES]: "routes.businesses",
  [APP_ROUTES.COMPANIES]: "routes.companies",
  [APP_ROUTES.USERS]: "routes.users",
  [APP_ROUTES.CLIENTS]: "routes.clients",
  [APP_ROUTES.STAFF]: "routes.staff",
  [APP_ROUTES.ROLES]: "routes.roles",
  [APP_ROUTES.SUBSCRIPTIONS]: "routes.subscriptions",
  [APP_ROUTES.PRODUCTS]: "routes.products",
  [APP_ROUTES.SUPPLIERS]: "routes.suppliers",
  [APP_ROUTES.OPENING_STOCKS]: "routes.openingStocks",
  [APP_ROUTES.PURCHASE_RETURNS]: "routes.purchaseReturns",
  [APP_ROUTES.STOCK_ADJUSTMENTS]: "routes.stockAdjustments",
  [APP_ROUTES.REPORTS]: "routes.reports",
  [APP_ROUTES.SALES_REPORTS]: "routes.salesReports",
  [APP_ROUTES.STAFF_REPORTS]: "routes.staffReports",
  [APP_ROUTES.PURCHASES]: "routes.purchases",
  [APP_ROUTES.SUPPLIER_PAYMENTS]: "routes.supplierPayments",
  [APP_ROUTES.PAYABLES]: "routes.payables",
  [APP_ROUTES.INPUT_TAX_REGISTER]: "routes.inputTaxRegister",
  [APP_ROUTES.STOCK_IN_HAND]: "routes.stockInHand",
  [APP_ROUTES.STOCK_LEDGER]: "routes.stockLedger",
  [APP_ROUTES.INVENTORY_SETTINGS]: "routes.inventorySettings",
  [APP_ROUTES.LOOKUPS]: "routes.lookups",
  [APP_ROUTES.BUSINESS_PERMISSIONS]: "routes.businessPermissions",
  [APP_ROUTES.BILLINGS]: "routes.billings",
  [APP_ROUTES.RECEIVABLES]: "routes.receivables",
  [APP_ROUTES.CLIENT_RECEIPTS]: "routes.clientReceipts",
  [APP_ROUTES.SALES_RETURNS]: "routes.salesReturns",
  [APP_ROUTES.SALES_SETTINGS]: "routes.salesSettings",
  [APP_ROUTES.CASH_ACCOUNTS]: "routes.cashAccounts",
  [APP_ROUTES.CURRENCY_SETTINGS]: "routes.currencySettings",
  [APP_ROUTES.TICKETS]: "routes.tickets",
  [APP_ROUTES.CONTACTS]: "routes.contacts",
  [APP_ROUTES.SCHEDULES]: "routes.schedules",
  [APP_ROUTES.ACTIVITY_LOGS]: "routes.activityLogs",
  [APP_ROUTES.FILES]: "routes.files",
  [APP_ROUTES.API_DOCS]: "routes.apiDocs",
  [APP_ROUTES.NOTIFICATIONS]: "routes.notifications",
  [APP_ROUTES.ACCOUNT]: "routes.account",
  [APP_ROUTES.SETTINGS]: "routes.settings",
  [COMMON_ROUTES.UNAUTHORIZED]: "routes.unauthorized",
  // Detail routes, matched after the id is normalised back to `:id`.
  [APP_ROUTES.BUSINESS_DETAIL]: "routes.business",
  [APP_ROUTES.CLIENT_DETAIL]: "routes.client",
  [APP_ROUTES.STAFF_DETAIL]: "routes.staffMember",
  [APP_ROUTES.USER_DETAIL]: "routes.user",
  [APP_ROUTES.COMPANY_DETAIL]: "routes.company",
};

/** @deprecated Prefer ROUTE_TITLE_KEYS + t(). English fallbacks for non-React callers. */
export const ROUTE_TITLES: Record<string, string> = {
  [PUBLIC_ROUTES.LOGIN]: "Login",
  [PUBLIC_ROUTES.EMAIL_LOGIN]: "Email login",
  [PUBLIC_ROUTES.VERIFY_OTP]: "Verify OTP",
  [PUBLIC_ROUTES.TWO_FACTOR]: "Two-step verification",
  [PUBLIC_ROUTES.FORGOT_PASSWORD]: "Forgot password",
  [PUBLIC_ROUTES.RESET_PASSWORD]: "Reset password",
  [APP_ROUTES.DASHBOARD]: "Dashboard",
  [APP_ROUTES.BUSINESSES]: "Businesses",
  [APP_ROUTES.COMPANIES]: "Companies",
  [APP_ROUTES.USERS]: "Users",
  [APP_ROUTES.CLIENTS]: "Clients",
  [APP_ROUTES.STAFF]: "Staff",
  [APP_ROUTES.ROLES]: "Roles",
  [APP_ROUTES.SUBSCRIPTIONS]: "Subscriptions",
  [APP_ROUTES.PRODUCTS]: "Products",
  [APP_ROUTES.SUPPLIERS]: "Suppliers",
  [APP_ROUTES.OPENING_STOCKS]: "Opening stock",
  [APP_ROUTES.PURCHASE_RETURNS]: "Purchase returns",
  [APP_ROUTES.STOCK_ADJUSTMENTS]: "Stock adjustments",
  [APP_ROUTES.REPORTS]: "Stock reports",
  [APP_ROUTES.SALES_REPORTS]: "Sales reports",
  [APP_ROUTES.STAFF_REPORTS]: "Staff reports",
  [APP_ROUTES.PURCHASES]: "Purchase invoices",
  [APP_ROUTES.SUPPLIER_PAYMENTS]: "Supplier payments",
  [APP_ROUTES.PAYABLES]: "Payables",
  [APP_ROUTES.INPUT_TAX_REGISTER]: "Input tax register",
  [APP_ROUTES.STOCK_IN_HAND]: "Stock in hand",
  [APP_ROUTES.STOCK_LEDGER]: "Stock ledger",
  [APP_ROUTES.INVENTORY_SETTINGS]: "Inventory settings",
  [APP_ROUTES.LOOKUPS]: "Lookups",
  [APP_ROUTES.BUSINESS_PERMISSIONS]: "Business permissions",
  [APP_ROUTES.BILLINGS]: "Billings",
  [APP_ROUTES.RECEIVABLES]: "Receivables",
  [APP_ROUTES.CLIENT_RECEIPTS]: "Client receipts",
  [APP_ROUTES.SALES_RETURNS]: "Sales returns",
  [APP_ROUTES.SALES_SETTINGS]: "Sales settings",
  [APP_ROUTES.CASH_ACCOUNTS]: "Cash and bank",
  [APP_ROUTES.CURRENCY_SETTINGS]: "Currency settings",
  [APP_ROUTES.TICKETS]: "Support tickets",
  [APP_ROUTES.CONTACTS]: "Website leads",
  [APP_ROUTES.SCHEDULES]: "Schedules",
  [APP_ROUTES.ACTIVITY_LOGS]: "Activity logs",
  [APP_ROUTES.FILES]: "Files",
  [APP_ROUTES.API_DOCS]: "API docs",
  [APP_ROUTES.NOTIFICATIONS]: "Notifications",
  [APP_ROUTES.ACCOUNT]: "Account",
  [APP_ROUTES.SETTINGS]: "Settings",
  [COMMON_ROUTES.UNAUTHORIZED]: "Unauthorized",
};

/** Where signed-in users land after login / guest-guard bounce. */
export const DEFAULT_HOME = APP_ROUTES.DASHBOARD;

/**
 * Single source of truth for which levels can see a route — mirrored into
 * `nav.config.ts` sidebar filtering and used to compose each level's route
 * tree in `level-routes.ts`. Omit a key to allow every signed-in user.
 */
export const ROUTE_ACCESS: Partial<Record<keyof typeof APP_ROUTES, EUserLevels[]>> = {
  BUSINESSES: [EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN],
  BUSINESS_DETAIL: [EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN],
  // Every tenant's for the platform owner; a business admin sees only its
  // own — the server scopes both lists by tenant.
  // Staff read these too; what they can change is decided by permission.
  COMPANIES: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.CLIENT,
    EUserLevels.ADMIN, EUserLevels.STAFF],
  USERS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  USER_DETAIL: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
  ],
  COMPANY_DETAIL: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
    EUserLevels.CLIENT,
  ],
  CLIENTS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  CLIENT_DETAIL: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  STAFF: [EUserLevels.ADMIN],
  STAFF_DETAIL: [EUserLevels.ADMIN],
  ROLES: [EUserLevels.ADMIN],
  SUBSCRIPTIONS: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
  ],
  PRODUCTS: [
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
  ],
  // Purchasing and stock: the business and its staff. What a staff member
  // may do on each page is decided by permission.
  SUPPLIERS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  OPENING_STOCKS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  PURCHASE_RETURNS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  STOCK_ADJUSTMENTS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  REPORTS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  SALES_REPORTS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  // Like the staff page itself: the business only.
  STAFF_REPORTS: [EUserLevels.ADMIN],
  PURCHASES: [EUserLevels.ADMIN, EUserLevels.STAFF],
  SUPPLIER_PAYMENTS: [EUserLevels.ADMIN, EUserLevels.STAFF],
  PAYABLES: [EUserLevels.ADMIN, EUserLevels.STAFF],
  INPUT_TAX_REGISTER: [EUserLevels.ADMIN, EUserLevels.STAFF],
  STOCK_IN_HAND: [EUserLevels.ADMIN, EUserLevels.STAFF],
  STOCK_LEDGER: [EUserLevels.ADMIN, EUserLevels.STAFF],
  // The switches themselves are the admin's alone.
  INVENTORY_SETTINGS: [EUserLevels.ADMIN],
  RECEIVABLES: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  CLIENT_RECEIPTS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  SALES_RETURNS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  SALES_SETTINGS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN],
  CASH_ACCOUNTS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
  // Same levels as `canSetCurrencySettings`: whoever issues billings.
  CURRENCY_SETTINGS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN],
  LOOKUPS: [
    EUserLevels.PLATFORM_OWNER,
  ],
  BUSINESS_PERMISSIONS: [EUserLevels.PLATFORM_OWNER],
  BILLINGS: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
    EUserLevels.CLIENT
  ],
  BILLING_DETAIL: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
    EUserLevels.CLIENT
  ],
  SCHEDULES: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.ADMIN,
  ],
  ACTIVITY_LOGS: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN],
  NOTIFICATIONS: [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
    EUserLevels.STAFF,
    EUserLevels.CLIENT
  ],
  // Support tickets: a business owner raises them, the platform works them.
  TICKETS: [EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN],
  TICKET_DETAIL: [EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN],
  // Website leads belong to the platform; only its owner works them.
  CONTACTS: [EUserLevels.PLATFORM_OWNER],
  FILES: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN],
  // API keys are issued to a business admin account and only it can use one.
  API_DOCS: [EUserLevels.ADMIN],
};

/**
 * Business-plan feature required for a route, beyond level access — checked
 * against the signed-in user's `subscriptionFeatures` (empty for platform
 * owner, who bypasses this check entirely, same as level access).
 */
export const ROUTE_FEATURE_ACCESS: Partial<
  Record<keyof typeof APP_ROUTES, ESubscriptionFeatures>
> = {
  STAFF: ESubscriptionFeatures.STAFF,
  STAFF_DETAIL: ESubscriptionFeatures.STAFF,
  API_DOCS: ESubscriptionFeatures.API_KEYS,
  ROLES: ESubscriptionFeatures.ROLES,
  PRODUCTS: ESubscriptionFeatures.PRODUCTS,
  SUPPLIERS: ESubscriptionFeatures.PRODUCTS,
  OPENING_STOCKS: ESubscriptionFeatures.PRODUCTS,
  PURCHASE_RETURNS: ESubscriptionFeatures.PRODUCTS,
  STOCK_ADJUSTMENTS: ESubscriptionFeatures.PRODUCTS,
  REPORTS: ESubscriptionFeatures.PRODUCTS,
  STAFF_REPORTS: ESubscriptionFeatures.STAFF,
  PURCHASES: ESubscriptionFeatures.PRODUCTS,
  SUPPLIER_PAYMENTS: ESubscriptionFeatures.PRODUCTS,
  PAYABLES: ESubscriptionFeatures.PRODUCTS,
  INPUT_TAX_REGISTER: ESubscriptionFeatures.PRODUCTS,
  STOCK_IN_HAND: ESubscriptionFeatures.PRODUCTS,
  STOCK_LEDGER: ESubscriptionFeatures.PRODUCTS,
  INVENTORY_SETTINGS: ESubscriptionFeatures.PRODUCTS,
};

function routeKeyMatches(suffix: string, pattern: string): boolean {
  const regex = new RegExp(
    `^${pattern.replace(/:[^/]+/g, "[^/]+").replace(/\//g, "\\/")}$`,
  );
  return regex.test(suffix);
}

/** Which `APP_ROUTES` key a (segment-stripped) pathname belongs to, if any. */
export function getRouteKeyForPath(
  pathname: string,
): keyof typeof APP_ROUTES | undefined {
  const suffix = stripLevelSegment(pathname);
  return (Object.keys(APP_ROUTES) as (keyof typeof APP_ROUTES)[]).find((key) =>
    routeKeyMatches(suffix, APP_ROUTES[key]),
  );
}

/**
 * If `pathname` requires a plan feature the business doesn't have, returns
 * the Unauthorized redirect target; otherwise `null`.
 */
export function getFeatureAccessRedirect(
  pathname: string,
  user: { level: EUserLevels; subscriptionFeatures?: ESubscriptionFeatures[] },
): string | null {
  // Same exemption as the server's `FeatureAccessGuard`.
  if (user.level <= EUserLevels.SUPER_ADMIN) return null;
  const key = getRouteKeyForPath(pathname);
  const feature = key ? ROUTE_FEATURE_ACCESS[key] : undefined;
  if (!feature) return null;
  if (user.subscriptionFeatures?.includes(feature)) return null;
  return COMMON_ROUTES.UNAUTHORIZED;
}

/** Build an absolute, role-prefixed URL, e.g. `buildLevelRoute(level, APP_ROUTES.BILLINGS)`. */
export function buildLevelRoute(level: EUserLevels, suffix: string): string {
  return `/${LEVEL_SEGMENTS[level]}${suffix}`;
}

/** Strip a leading role segment (`/platform-owner/billings` → `/billings`), else unchanged. */
export function stripLevelSegment(pathname: string): string {
  const [, first, ...rest] = pathname.split("/");
  if (!first || !LEVEL_SEGMENT_VALUES.includes(first)) return pathname;
  return `/${rest.join("/")}`;
}

/**
 * If `pathname` is the bare `/dashboard` meta route, or sits under another
 * role's segment, returns the path to redirect `level` back to their own
 * dashboard; otherwise `null`.
 */
export function getLevelAccessRedirect(
  pathname: string,
  level: EUserLevels,
): string | null {
  if (pathname === APP_ROUTES.DASHBOARD) {
    return buildLevelRoute(level, APP_ROUTES.DASHBOARD);
  }
  const first = pathname.split("/")[1];
  if (!first || !LEVEL_SEGMENT_VALUES.includes(first)) return null;
  if (first === LEVEL_SEGMENTS[level]) return null;
  return buildLevelRoute(level, APP_ROUTES.DASHBOARD);
}

export function getRouteTitleKey(
  pathname: string,
): TranslationKey | undefined {
  return ROUTE_TITLE_KEYS[stripLevelSegment(pathname)];
}

export function getRouteTitle(pathname: string): string | undefined {
  return ROUTE_TITLES[stripLevelSegment(pathname)];
}
