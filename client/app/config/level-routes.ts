/**
 * Per-role route composition — consumed only by `routes.ts` (vite-node,
 * relative imports only, no `~` alias).
 */

import { route, type RouteConfigEntry } from "@react-router/dev/routes";
import { EUserLevels } from "@payback-billing/contracts";
import { APP_ROUTES, LEVEL_SEGMENTS, ROUTE_ACCESS } from "./routes.config";

const PROTECTED_ROUTE_FILES: Partial<Record<keyof typeof APP_ROUTES, string>> = {
  BUSINESSES: "pages/protected/businesses.tsx",
  BUSINESS_DETAIL: "pages/protected/business-detail.tsx",
  USER_DETAIL: "pages/protected/user-detail.tsx",
  COMPANIES: "pages/protected/companies.tsx",
  COMPANY_DETAIL: "pages/protected/company-detail.tsx",
  USERS: "pages/protected/users.tsx",
  CLIENTS: "pages/protected/clients.tsx",
  CLIENT_DETAIL: "pages/protected/client-detail.tsx",
  STAFF: "pages/protected/staff.tsx",
  STAFF_DETAIL: "pages/protected/staff-detail.tsx",
  ROLES: "pages/protected/roles.tsx",
  SUBSCRIPTIONS: "pages/protected/subscriptions.tsx",
  PRODUCTS: "pages/protected/products.tsx",
  SUPPLIERS: "pages/protected/suppliers.tsx",
  OPENING_STOCKS: "pages/protected/opening-stocks.tsx",
  PURCHASE_RETURNS: "pages/protected/purchase-returns.tsx",
  STOCK_ADJUSTMENTS: "pages/protected/stock-adjustments.tsx",
  REPORTS: "pages/protected/reports.tsx",
  SALES_REPORTS: "pages/protected/sales-reports.tsx",
  STAFF_REPORTS: "pages/protected/staff-reports.tsx",
  PURCHASES: "pages/protected/purchases.tsx",
  SUPPLIER_PAYMENTS: "pages/protected/supplier-payments.tsx",
  PAYABLES: "pages/protected/payables.tsx",
  INPUT_TAX_REGISTER: "pages/protected/input-tax-register.tsx",
  STOCK_IN_HAND: "pages/protected/stock-in-hand.tsx",
  STOCK_LEDGER: "pages/protected/stock-ledger.tsx",
  INVENTORY_SETTINGS: "pages/protected/inventory-settings.tsx",
  LOOKUPS: "pages/protected/lookups.tsx",
  BUSINESS_PERMISSIONS: "pages/protected/business-permissions.tsx",
  BILLINGS: "pages/protected/billings.tsx",
  BILLING_DETAIL: "pages/protected/billing-detail.tsx",
  RECEIVABLES: "pages/protected/receivables.tsx",
  CLIENT_RECEIPTS: "pages/protected/client-receipts.tsx",
  SALES_RETURNS: "pages/protected/sales-returns.tsx",
  SALES_SETTINGS: "pages/protected/sales-settings.tsx",
  CASH_ACCOUNTS: "pages/protected/cash-accounts.tsx",
  CURRENCY_SETTINGS: "pages/protected/currency-settings.tsx",
  TICKETS: "pages/protected/tickets.tsx",
  TICKET_DETAIL: "pages/protected/ticket-detail.tsx",
  CONTACTS: "pages/protected/contacts.tsx",
  SCHEDULES: "pages/protected/schedules.tsx",
  ACTIVITY_LOGS: "pages/protected/activity-logs.tsx",
  FILES: "pages/protected/files.tsx",
  API_DOCS: "pages/protected/api-docs.tsx",
  NOTIFICATIONS: "pages/protected/notifications.tsx",
  ACCOUNT: "pages/protected/account.tsx",
  SETTINGS: "pages/protected/settings.tsx",
};

const LEVEL_DASHBOARD_FILES: Record<EUserLevels, string> = {
  [EUserLevels.PLATFORM_OWNER]: "pages/protected/dashboard-platform-owner.tsx",
  [EUserLevels.SUPER_ADMIN]: "pages/protected/dashboard-owner.tsx",
  [EUserLevels.ADMIN]: "pages/protected/dashboard-admin.tsx",
  [EUserLevels.STAFF]: "pages/protected/dashboard-staff.tsx",
  [EUserLevels.CLIENT]: "pages/protected/dashboard-client.tsx",
};

/** Strip the leading `/` — `route()` paths here are relative to the app-shell layout. */
const relative = (suffix: string) => suffix.replace(/^\//, "");

/** All routes for one role, mounted under `/<segment>/...`. */
export function buildLevelRoutes(level: EUserLevels): RouteConfigEntry[] {
  const segment = LEVEL_SEGMENTS[level];
  const entries: RouteConfigEntry[] = [
    route(`${segment}/dashboard`, LEVEL_DASHBOARD_FILES[level]),
  ];

  for (const key of Object.keys(PROTECTED_ROUTE_FILES) as (keyof typeof APP_ROUTES)[]) {
    const allowed = ROUTE_ACCESS[key];
    if (allowed && !allowed.includes(level)) continue;
    entries.push(
      route(`${segment}/${relative(APP_ROUTES[key])}`, PROTECTED_ROUTE_FILES[key]!, {
        id: `${segment}/${key}`,
      }),
    );
  }

  return entries;
}
