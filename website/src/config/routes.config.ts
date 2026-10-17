import { appHref, getSiteConfig } from "./site.config";

export const SITE_ROUTES = {
  HOME: "/",
  TERMS: "/terms",
  PRIVACY: "/privacy",
} as const;

export type SiteRoute = (typeof SITE_ROUTES)[keyof typeof SITE_ROUTES];

/** Paths on the client app (under `PUBLIC_APP_URL`). Match client routes. */
export const APP_ROUTES = {
  LOGIN: "/",
  HOME: "/home",
} as const;

export type AppRoute = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];

export function getLoginUrl(site = getSiteConfig()): string {
  return appHref(APP_ROUTES.LOGIN, site);
}

export function getDashboardUrl(site = getSiteConfig()): string {
  return appHref(APP_ROUTES.HOME, site);
}
