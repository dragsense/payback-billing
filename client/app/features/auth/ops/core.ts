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
  TImpersonationExchangeData,
  TLoginData,
  TResetPasswordWithOtpData,
  TVerifyOtpData,
  TResendOtpData,
} from "@payback-billing/contracts";
import { markRefreshUnavailable, setCsrfToken } from "~/lib/api";
import { queryClient } from "~/lib/query";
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
 * Impersonation landing (`/auth/impersonate`) can replace a session that
 * already lived on the business host (e.g. a previous "open business"
 * tab) — so the stale CSRF token and every cached query from the old
 * identity must be dropped too, not just the session row.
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
    toast: false as const,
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
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.emailLogin(vars as TEmailLoginData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.emailLogin]", error.message);
    },
  },
  forgotPassword: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.forgotPassword(vars as TForgotPasswordData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.forgotPassword]", error.message);
    },
  },
  resetPassword: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.resetPasswordWithOtp(vars as TResetPasswordWithOtpData),
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.resetPassword]", error.message);
    },
  },
  verifyOtp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) => authService.verifyOtp(vars as TVerifyOtpData),
    auto: true,
    onSuccess: (result: unknown) => {
      applyLoginSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.verifyOtp]", error.message);
    },
  },
  /**
   * New-tab half of "open business" — trades the link token for an admin
   * session on this host.
   */
  exchangeImpersonation: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.exchangeImpersonation(vars as TImpersonationExchangeData),
    auto: true,
    onSuccess: (result: unknown) => {
      applyImpersonationSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.exchangeImpersonation]", error.message);
    },
  },
  /** New OTP for the open challenge — the caller stores the new challenge. */
  resendOtp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) => authService.resendOtp(vars as TResendOtpData),
    auto: false,
  },
  /** Sign out everywhere, then drop this browser's session. */
  logoutAll: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: () => authService.logoutAll(),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: () => clearAuthCache(),
  },
} satisfies Record<string, OpConfig>;

export type AuthOpsCore = typeof authOpsCore;
export type AuthOpName = keyof AuthOpsCore;

/** Invalidate the shared session query (e.g. after profile update). */
export function invalidateAuthSession() {
  invalidateQueriesKey(authKeys.session());
}

export type { IMessageResponse, IOtpChallenge };
