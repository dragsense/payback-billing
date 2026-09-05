import {
  APP_ROUTES,
  ROOT_ROUTE,
  ROUTE_TITLE_KEYS,
  ROUTE_TITLES,
} from "./routes.config";
import type { TranslationKey } from "../locales";

export type BreadcrumbItem = {
  labelKey?: TranslationKey;
  /** English fallback when no key / for non-React callers. */
  label: string;
  href: string;
};

/** Build breadcrumb trail from pathname + route title keys. */
export function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === ROOT_ROUTE || pathname === APP_ROUTES.DASHBOARD) return [];

  const items: BreadcrumbItem[] = [];
  const parts = pathname.split("/").filter(Boolean);
  let current = "";

  for (const part of parts) {
    current += `/${part}`;
    if (current === APP_ROUTES.DASHBOARD) continue;
    const labelKey = ROUTE_TITLE_KEYS[current];
    const title = ROUTE_TITLES[current];
    items.push({
      labelKey,
      label:
        title ??
        part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, " "),
      href: current,
    });
  }

  return items;
}

/** Show crumbs for any page below dashboard (Dashboard → Current). */
export function shouldShowBreadcrumbs(items: BreadcrumbItem[]): boolean {
  return items.length >= 1;
}
