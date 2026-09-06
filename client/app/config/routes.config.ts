/**
 * Single source of truth for URLs.
 * Never hardcode a path in a component — import from here.
 *
 * Relative import only: `routes.ts` is loaded by vite-node without the `~` alias.
 */

import type { TranslationKey } from "../locales";

export const ROOT_ROUTE = "/" as const;

/** Reachable without a session. Login lives at `/`. */
export const PUBLIC_ROUTES = {
  LOGIN: ROOT_ROUTE,
  EMAIL_LOGIN: "/email-login",
  VERIFY_OTP: "/verify-otp",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
} as const;
export type PublicRoute = (typeof PUBLIC_ROUTES)[keyof typeof PUBLIC_ROUTES];

/** Behind the app shell (session required). */
export const APP_ROUTES = {
  DASHBOARD: "/dashboard",
  /** @deprecated use DASHBOARD */
  HOME: "/dashboard",
  BUSINESSES: "/businesses",
  BUSINESS_DETAIL: "/businesses/:id",
  CLIENTS: "/clients",
  CLIENT_DETAIL: "/clients/:id",
  STAFF: "/staff",
  SUBSCRIPTIONS: "/subscriptions",
  LOOKUPS: "/lookups",
  BILLINGS: "/billings",
  SCHEDULES: "/schedules",
  ACTIVITY_LOGS: "/activity-logs",
  FILES: "/files",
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
  [PUBLIC_ROUTES.FORGOT_PASSWORD]: "routes.forgotPassword",
  [PUBLIC_ROUTES.RESET_PASSWORD]: "routes.resetPassword",
  [APP_ROUTES.DASHBOARD]: "routes.dashboard",
  [APP_ROUTES.BUSINESSES]: "routes.businesses",
  [APP_ROUTES.CLIENTS]: "routes.clients",
  [APP_ROUTES.STAFF]: "routes.staff",
  [APP_ROUTES.SUBSCRIPTIONS]: "routes.subscriptions",
  [APP_ROUTES.LOOKUPS]: "routes.lookups",
  [APP_ROUTES.BILLINGS]: "routes.billings",
  [APP_ROUTES.SCHEDULES]: "routes.schedules",
  [APP_ROUTES.ACTIVITY_LOGS]: "routes.activityLogs",
  [APP_ROUTES.FILES]: "routes.files",
  [APP_ROUTES.NOTIFICATIONS]: "routes.notifications",
  [APP_ROUTES.ACCOUNT]: "routes.account",
  [APP_ROUTES.SETTINGS]: "routes.settings",
  [COMMON_ROUTES.UNAUTHORIZED]: "routes.unauthorized",
};

/** @deprecated Prefer ROUTE_TITLE_KEYS + t(). English fallbacks for non-React callers. */
export const ROUTE_TITLES: Record<string, string> = {
  [PUBLIC_ROUTES.LOGIN]: "Login",
  [PUBLIC_ROUTES.EMAIL_LOGIN]: "Email login",
  [PUBLIC_ROUTES.VERIFY_OTP]: "Verify OTP",
  [PUBLIC_ROUTES.FORGOT_PASSWORD]: "Forgot password",
  [PUBLIC_ROUTES.RESET_PASSWORD]: "Reset password",
  [APP_ROUTES.DASHBOARD]: "Dashboard",
  [APP_ROUTES.BUSINESSES]: "Businesses",
  [APP_ROUTES.CLIENTS]: "Clients",
  [APP_ROUTES.STAFF]: "Staff",
  [APP_ROUTES.SUBSCRIPTIONS]: "Subscriptions",
  [APP_ROUTES.LOOKUPS]: "Lookups",
  [APP_ROUTES.BILLINGS]: "Billings",
  [APP_ROUTES.SCHEDULES]: "Schedules",
  [APP_ROUTES.ACTIVITY_LOGS]: "Activity logs",
  [APP_ROUTES.FILES]: "Files",
  [APP_ROUTES.NOTIFICATIONS]: "Notifications",
  [APP_ROUTES.ACCOUNT]: "Account",
  [APP_ROUTES.SETTINGS]: "Settings",
  [COMMON_ROUTES.UNAUTHORIZED]: "Unauthorized",
};

/** Where signed-in users land after login / guest-guard bounce. */
export const DEFAULT_HOME = APP_ROUTES.DASHBOARD;

export function getRouteTitleKey(
  pathname: string,
): TranslationKey | undefined {
  return ROUTE_TITLE_KEYS[pathname];
}

export function getRouteTitle(pathname: string): string | undefined {
  return ROUTE_TITLES[pathname];
}

/** Route-level access — omit a path to allow every signed-in user. */
export function canAccessRoute(_pathname: string, _user?: unknown): boolean {
  return true;
}
