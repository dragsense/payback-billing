/**
 * App configuration — settings and routes as data.
 *
 * ```txt
 * config/
 *   app.config.ts     name, logos (public/), API origin
 *   routes.config.ts  routes, titles, access helpers
 * ```
 */
export { getAppConfig, type AppConfig } from "./app.config";

export {
  APP_ROUTES,
  COMMON_ROUTES,
  DEFAULT_HOME,
  PUBLIC_ROUTES,
  ROOT_ROUTE,
  ROUTE_TITLES,
  canAccessRoute,
  getRouteTitle,
  type AppRoute,
  type PublicRoute,
} from "./routes.config";
