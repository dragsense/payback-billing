/**
 * Single source of truth for URLs.
 * Never hardcode a path in a component — import from here.
 *
 * Relative import only: `routes.ts` is loaded by vite-node without the `~` alias.
 */

export const ROOT_ROUTE = "/" as const;

/** Reachable without a session. Login lives at `/`. */
export const PUBLIC_ROUTES = {
  LOGIN: ROOT_ROUTE,
  EMAIL_LOGIN: "/email-login",
  VERIFY_OTP: "/verify-otp",
} as const;
export type PublicRoute = (typeof PUBLIC_ROUTES)[keyof typeof PUBLIC_ROUTES];

/** Behind the app shell (session required). */
export const APP_ROUTES = {
  HOME: "/home",
} as const;
export type AppRoute = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];

export const COMMON_ROUTES = {
  UNAUTHORIZED: "/unauthorized",
  NOT_FOUND: "*",
} as const;

/** Page titles by path — document title / shell header. */
export const ROUTE_TITLES: Record<string, string> = {
  [PUBLIC_ROUTES.LOGIN]: "Login",
  [PUBLIC_ROUTES.EMAIL_LOGIN]: "Email login",
  [PUBLIC_ROUTES.VERIFY_OTP]: "Verify OTP",
  [APP_ROUTES.HOME]: "Home",
  [COMMON_ROUTES.UNAUTHORIZED]: "Unauthorized",
};

/** Where signed-in users land after login / guest-guard bounce. */
export const DEFAULT_HOME = APP_ROUTES.HOME;

export function getRouteTitle(pathname: string): string | undefined {
  return ROUTE_TITLES[pathname];
}

/** Route-level access — omit a path to allow every signed-in user. */
export function canAccessRoute(_pathname: string, _user?: unknown): boolean {
  return true;
}
