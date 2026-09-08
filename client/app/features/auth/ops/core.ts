/**
 * Auth ops catalog — login / email-login / verify-otp / forgot / reset.
 * Session lives in React Query only (`authKeys.session` via useSession).
 * Page packs pick from here via pickOps — not a separate UI store.
 */
import type {
  IAuthUser,
  ILoginResponse,
  IMessageResponse,
  IOtpChallenge,
  TEmailLoginData,
  TForgotPasswordData,
  TLoginData,
  TResetPasswordWithOtpData,
  TVerifyOtpData,
} from "@payback-billing/contracts";
import { markRefreshUnavailable, setCsrfToken } from "~/lib/api";
import { queryClient } from "~/lib/query";
import { opT } from "~/locales";
import { invalidateQueriesKey, type OpConfig } from "~/ops";
import { authService } from "../api";

import { authKeys } from "../query-keys";

export type AppSession = {
  user: IAuthUser;
};

/** GET /auth/me — guests resolve to null (no throw). */
export async function fetchSessionUser() {
  try {
    return await authService.me();
  } catch {
    return null;
  }
}

/** Wipe CSRF + session cache + non-auth queries (401 / logout). */
export function clearAuthCache() {
  setCsrfToken(null);
  markRefreshUnavailable();
  queryClient.setQueryData(authKeys.session(), null);
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.all[0],
  });
}

export function applyLoginSession(response: ILoginResponse) {
  queryClient.setQueryData(authKeys.session(), response.user);
}

/**
 * Impersonation swaps the session cookie to a *different* user while the
 * platform owner is already authenticated (unlike login, which always
 * follows a logout that already cleared the cache) — so the stale CSRF
 * token and every cached query from the old identity must be dropped too,
 * not just the session row.
 */
export function applyImpersonationSession(response: ILoginResponse) {
  if (response.csrfToken) setCsrfToken(response.csrfToken);
  queryClient.setQueryData(authKeys.session(), response.user);
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.all[0],
  });
}

export const authOpsCore = {
  login: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => authService.login(vars as TLoginData),
    auto: true,
    onSuccess: (result: unknown) => {
      applyLoginSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.login]", error.message);
    },
  },
  emailLogin: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.emailLogin(vars as TEmailLoginData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.emailLogin]", error.message);
    },
  },
  forgotPassword: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.forgotPassword(vars as TForgotPasswordData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.forgotPassword]", error.message);
    },
  },
  resetPassword: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.resetPasswordWithOtp(vars as TResetPasswordWithOtpData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.resetPassword]", error.message);
    },
  },
  verifyOtp: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => authService.verifyOtp(vars as TVerifyOtpData),
    auto: true,
    onSuccess: (result: unknown) => {
      applyLoginSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.verifyOtp]", error.message);
    },
  },
  /** Platform owner "open business" — no form, confirm + direct action. */
  impersonateBusiness: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.impersonate((vars as { businessId: string }).businessId),
    confirm: {
      tone: "default" as const,
      title: () => opT("businesses.impersonate.confirmTitle"),
      description: () => opT("businesses.impersonate.confirmDescription"),
      confirmLabel: () => opT("businesses.impersonate.confirmLabel"),
    },
    auto: false,
    onSuccess: (result: unknown) => {
      applyImpersonationSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.impersonateBusiness]", error.message);
    },
  },
  /** Business owner "open business" — no form, confirm + direct action. */
  impersonateMyBusiness: {
    kind: "mutation" as const,
    mutate: () => authService.impersonateMyBusiness(),
    confirm: {
      tone: "default" as const,
      title: () => opT("dashboard.owner.openBusiness.confirmTitle"),
      description: () => opT("dashboard.owner.openBusiness.confirmDescription"),
      confirmLabel: () => opT("dashboard.owner.openBusiness.confirmLabel"),
    },
    auto: false,
    onSuccess: (result: unknown) => {
      applyImpersonationSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.impersonateMyBusiness]", error.message);
    },
  },
} satisfies Record<string, OpConfig>;

export type AuthOpsCore = typeof authOpsCore;
export type AuthOpName = keyof AuthOpsCore;

/** Invalidate the shared session query (e.g. after profile update). */
export function invalidateAuthSession() {
  invalidateQueriesKey(authKeys.session());
}

export type { IMessageResponse, IOtpChallenge };
