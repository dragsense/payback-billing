import {
  APP_ROUTES,
  LEVEL_SEGMENT_VALUES,
  ROOT_ROUTE,
  ROUTE_TITLE_KEYS,
  ROUTE_TITLES,
  stripLevelSegment,
} from "./routes.config";
import type { TranslationKey } from "../locales";

export type BreadcrumbItem = {
  labelKey?: TranslationKey;
  /** English fallback when no key / for non-React callers. */
  label: string;
  href: string;
};

/** Any `/dashboard` or `/<role>/dashboard` path is treated as home — no breadcrumb. */
function isDashboardRoute(pathname: string): boolean {
  const suffix = stripLevelSegment(pathname);
  return suffix === APP_ROUTES.DASHBOARD || suffix.startsWith(`${APP_ROUTES.DASHBOARD}/`);
}

/** Build breadcrumb trail from pathname + route title keys. */
export function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === ROOT_ROUTE || isDashboardRoute(pathname)) return [];

  const items: BreadcrumbItem[] = [];
  const parts = pathname.split("/").filter(Boolean);
  let current = "";

  parts.forEach((part, index) => {
    current += `/${part}`;
    if (index === 0 && LEVEL_SEGMENT_VALUES.includes(part)) return;
    if (isDashboardRoute(current)) return;
    const suffix = stripLevelSegment(current);
    const labelKey = ROUTE_TITLE_KEYS[suffix];
    const title = ROUTE_TITLES[suffix];
    items.push({
      labelKey,
      label:
        title ??
        part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, " "),
      href: current,
    });
  });

  return items;
}

/** Show crumbs for any page below dashboard (Dashboard → Current). */
export function shouldShowBreadcrumbs(items: BreadcrumbItem[]): boolean {
  return items.length >= 1;
}
