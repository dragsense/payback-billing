/**
 * Route tree only — page modules live under `pages/`.
 *
 * ```txt
 * blank-shell.tsx (all routes)
 *   auth/impersonate             "open business" new-tab landing (no guard)
 *   guest-guard → auth-shell     / (login), email-login, verify-otp, two-factor,
 *                                forgot-password, reset-password
 *   auth-guard → level-guard → access-guard → portal-guard → app-shell   dashboard,
 *     platform-owner/…, owner/…, [feature-guard] admin/…, staff/…, client/…
 * ```
 */
import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";
import { EUserLevels } from "@payback-billing/contracts";
import {
  APP_ROUTES,
  COMMON_ROUTES,
  PUBLIC_ROUTES,
} from "./config/routes.config";
import { buildLevelRoutes } from "./config/level-routes";

/** Config stores absolute paths for links; route() wants them relative. */
const path = (value: string) => value.replace(/^\//, "");

export default [
  layout("layouts/global/blank-shell.tsx", [
    // Outside guest-guard: must run even if this host already has a session.
    route(path(PUBLIC_ROUTES.IMPERSONATE), "pages/public/auth/impersonate.tsx"),
    layout("routes/guards/guest-guard.tsx", [
      layout("layouts/global/auth-shell.tsx", [
        index("pages/public/auth/login.tsx"),
        route(
          path(PUBLIC_ROUTES.EMAIL_LOGIN),
          "pages/public/auth/email-login.tsx",
        ),
        route(
          path(PUBLIC_ROUTES.VERIFY_OTP),
          "pages/public/auth/verify-otp.tsx",
        ),
        route(
          path(PUBLIC_ROUTES.TWO_FACTOR),
          "pages/public/auth/two-factor.tsx",
        ),
        route(
          path(PUBLIC_ROUTES.FORGOT_PASSWORD),
          "pages/public/auth/forgot-password.tsx",
        ),
        route(
          path(PUBLIC_ROUTES.RESET_PASSWORD),
          "pages/public/auth/reset-password.tsx",
        ),
      ]),
    ]),
    layout("routes/guards/auth-guard.tsx", [
      layout("routes/guards/level-gaurd.tsx", [
        layout("routes/guards/access-guard.tsx", [
          layout("routes/guards/portal-guard.tsx", [
          layout("layouts/global/app-shell.tsx", [
              route(APP_ROUTES.DASHBOARD, "pages/protected/dashboard.tsx"),
            ...buildLevelRoutes(EUserLevels.PLATFORM_OWNER),
            ...buildLevelRoutes(EUserLevels.SUPER_ADMIN),
            layout(
              "routes/guards/feature-guard.tsx",
              buildLevelRoutes(EUserLevels.ADMIN),
            ),
            ...buildLevelRoutes(EUserLevels.STAFF),
            ...buildLevelRoutes(EUserLevels.CLIENT),
            route(
              path(COMMON_ROUTES.UNAUTHORIZED),
              "pages/protected/unauthorized.tsx",
            ),
          ]),
          ]),
        ]),
      ]),
    ]),
  ]),
] satisfies RouteConfig;
