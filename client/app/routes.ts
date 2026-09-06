/**
 * Route tree only — page modules live under `pages/`.
 *
 * ```txt
 * blank-shell.tsx (all routes)
 *   guest-guard → auth-shell     / (login), email-login, verify-otp,
 *                                forgot-password, reset-password
 *   auth-guard → access-guard → app-shell   dashboard, businesses, …
 * ```
 */
import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";
import {
  APP_ROUTES,
  COMMON_ROUTES,
  PUBLIC_ROUTES,
} from "./config/routes.config";

/** Config stores absolute paths for links; route() wants them relative. */
const path = (value: string) => value.replace(/^\//, "");

export default [
  layout("layouts/global/blank-shell.tsx", [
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
      layout("routes/guards/access-guard.tsx", [
        layout("layouts/global/app-shell.tsx", [
          route(
            path(APP_ROUTES.DASHBOARD),
            "pages/protected/dashboard.tsx",
          ),
          route(
            path(APP_ROUTES.BUSINESSES),
            "pages/protected/businesses.tsx",
          ),
          route(
            "businesses/:id",
            "pages/protected/business-detail.tsx",
          ),
          route(
            path(APP_ROUTES.CLIENTS),
            "pages/protected/clients.tsx",
          ),
          route(
            "clients/:id",
            "pages/protected/client-detail.tsx",
          ),
          route(
            path(APP_ROUTES.STAFF),
            "pages/protected/staff.tsx",
          ),
          route(
            path(APP_ROUTES.SUBSCRIPTIONS),
            "pages/protected/subscriptions.tsx",
          ),
          route(path(APP_ROUTES.LOOKUPS), "pages/protected/lookups.tsx"),
          route(path(APP_ROUTES.BILLINGS), "pages/protected/billings.tsx"),
          route(
            path(APP_ROUTES.SCHEDULES),
            "pages/protected/schedules.tsx",
          ),
          route(
            path(APP_ROUTES.ACTIVITY_LOGS),
            "pages/protected/activity-logs.tsx",
          ),
          route(path(APP_ROUTES.FILES), "pages/protected/files.tsx"),
          route(
            path(APP_ROUTES.NOTIFICATIONS),
            "pages/protected/notifications.tsx",
          ),
          route(path(APP_ROUTES.ACCOUNT), "pages/protected/account.tsx"),
          route(path(APP_ROUTES.SETTINGS), "pages/protected/settings.tsx"),
          route(
            path(COMMON_ROUTES.UNAUTHORIZED),
            "pages/protected/unauthorized.tsx",
          ),
        ]),
      ]),
    ]),
  ]),
] satisfies RouteConfig;
