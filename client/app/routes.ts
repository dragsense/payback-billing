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

/**
 * Route tree only — page modules live under `pages/`.
 *
 * ```txt
 * blank-shell.tsx (all routes)
 *   guest-guard → auth-shell     / (login), email-login, verify-otp
 *   auth-guard → access-guard → app-shell   home, …
 * ```
 */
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
      ]),
    ]),
    layout("routes/guards/auth-guard.tsx", [
      layout("routes/guards/access-guard.tsx", [
        layout("layouts/global/app-shell.tsx", [
          route(path(APP_ROUTES.HOME), "pages/protected/home.tsx"),
          route(
            path(COMMON_ROUTES.UNAUTHORIZED),
            "pages/protected/unauthorized.tsx",
          ),
        ]),
      ]),
    ]),
  ]),
] satisfies RouteConfig;
