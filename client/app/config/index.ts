/**
 * App configuration — settings and routes as data.
 *
 * ```txt
 * config/
 *   app.config.ts         name, logos (public/), API origin
 *   routes.config.ts      routes, titles, access helpers
 *   nav.config.ts         sidebar groups / items
 *   breadcrumb.config.ts  crumb trail from pathname
 * ```
 */
export { getAppConfig, type AppConfig } from "./app.config";

export {
  APP_ROUTES,
  COMMON_ROUTES,
  DEFAULT_HOME,
  LEVEL_SEGMENTS,
  LEVEL_SEGMENT_VALUES,
  PUBLIC_ROUTES,
  ROOT_ROUTE,
  ROUTE_ACCESS,
  ROUTE_FEATURE_ACCESS,
  ROUTE_TITLES,
  ROUTE_TITLE_KEYS,
  buildLevelRoute,
  getFeatureAccessRedirect,
  getLevelAccessRedirect,
  getRouteKeyForPath,
  getRouteTitle,
  getRouteTitleKey,
  stripLevelSegment,
  type AppRoute,
  type PublicRoute,
} from "./routes.config";

export {
  canAccessRoute,
  getNavItems,
  getAccountNavItems,
  type NavItem,
  type NavItemGroup,
} from "./nav.config";

export {
  buildBreadcrumbs,
  shouldShowBreadcrumbs,
  type BreadcrumbItem,
} from "./breadcrumb.config";
