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
import { invalidateQueriesKey, type OpConfig } from "~/ops";
import { authService } from "../api";
import {
  EmailLoginForm,
  ForgotPasswordForm,
  LoginForm,
  ResetPasswordForm,
  VerifyOtpForm,
} from "../form";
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

export const authOpsCore = {
  login: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => authService.login(vars as TLoginData),
    component: LoginForm,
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
    component: EmailLoginForm,
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.emailLogin]", error.message);
    },
  },
  forgotPassword: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.forgotPassword(vars as TForgotPasswordData),
    component: ForgotPasswordForm,
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.forgotPassword]", error.message);
    },
  },
  resetPassword: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.resetPasswordWithOtp(vars as TResetPasswordWithOtpData),
    component: ResetPasswordForm,
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.resetPassword]", error.message);
    },
  },
  verifyOtp: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => authService.verifyOtp(vars as TVerifyOtpData),
    component: VerifyOtpForm,
    auto: true,
    onSuccess: (result: unknown) => {
      applyLoginSession(result as ILoginResponse);
    },
    onError: (error: Error) => {
      console.error("[auth.verifyOtp]", error.message);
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
