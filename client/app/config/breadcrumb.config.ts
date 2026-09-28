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
  /**
   * Omitted when that path is not a page of its own.
   *
   * `/owners/:id` and `/companies/:id` have no list route above them — a person
   * is reached from the business or client that owns them — so the `owners`
   * segment is a label, not a link to a 404.
   */
  href?: string;
};

/** Any `/dashboard` or `/<role>/dashboard` path is treated as home — no breadcrumb. */
function isDashboardRoute(pathname: string): boolean {
  const suffix = stripLevelSegment(pathname);
  return suffix === APP_ROUTES.DASHBOARD || suffix.startsWith(`${APP_ROUTES.DASHBOARD}/`);
}

/** `/owners/3f2a…` → `/owners/:id`, so a detail route can be looked up. */
const ID_SEGMENT =
  /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi;

function toRoutePattern(suffix: string): string {
  return suffix.replace(ID_SEGMENT, "/:id");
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
    const pattern = toRoutePattern(suffix);
    const labelKey = ROUTE_TITLE_KEYS[suffix] ?? ROUTE_TITLE_KEYS[pattern];
    const title = ROUTE_TITLES[suffix] ?? ROUTE_TITLES[pattern];

    /**
     * Linked only when this exact path is a page. An intermediate segment that
     * has no route of its own — `owners`, `companies` — would otherwise be a
     * link to nothing.
     */
    const isPage = Boolean(ROUTE_TITLE_KEYS[suffix] ?? ROUTE_TITLES[suffix]);

    items.push({
      labelKey,
      label:
        title ??
        part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, " "),
      ...(isPage ? { href: current } : {}),
    });
  });

  return items;
}

/** Show crumbs for any page below dashboard (Dashboard → Current). */
export function shouldShowBreadcrumbs(items: BreadcrumbItem[]): boolean {
  return items.length >= 1;
}
