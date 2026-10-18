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
  TConfirmEmailOtpData,
  TConfirmPasswordData,
  TConfirmTotpData,
  TDisableTwoFactorData,
  TSendTwoFactorEmailData,
  TSetPreferredTwoFactorData,
  TTrustedDeviceSettingsData,
  TVerifyTwoFactorData,
} from "@payback-billing/contracts";
import { markRefreshUnavailable, setCsrfToken } from "~/lib/api";
import { queryClient } from "~/lib/query";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { authService } from "../api";

import { authKeys } from "../query-keys";
import { isTwoFactorChallenge } from "../session";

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

function refetchTwoFactor(_r: unknown, _v: unknown, ops: OpsBag) {
  refetchOp(ops, "twoFactorStatus");
}

function refetchTrustedDevices(_r: unknown, _v: unknown, ops: OpsBag) {
  refetchOp(ops, "trustedDevices");
}

export const authOpsCore = {
  login: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) => authService.login(vars as TLoginData),
    auto: true,
    // A two-factor challenge is not a session — the form moves to its step.
    onSuccess: (result: unknown) => {
      if (!isTwoFactorChallenge(result)) {
        applyLoginSession(result as ILoginResponse);
      }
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
      if (!isTwoFactorChallenge(result)) {
        applyLoginSession(result as ILoginResponse);
      }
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
  /** Second step of a sign-in — the session arrives only here. */
  verifyTwoFactor: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.verifyTwoFactor(vars as TVerifyTwoFactorData),
    auto: true,
    onSuccess: (result: unknown) => {
      applyLoginSession(result as ILoginResponse);
    },
  },
  /** Email (or re-email) the code of an open two-factor sign-in. */
  sendTwoFactorEmail: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.sendTwoFactorEmail(vars as TSendTwoFactorEmailData),
    auto: false,
  },
  /** The signed-in user's own two-factor settings. */
  twoFactorStatus: {
    kind: "query" as const,
    fetch: () => authService.twoFactorStatus(),
    queryKey: () => authKeys.twoFactor(),
    invalidateKey: authKeys.twoFactor(),
  },
  setupTotp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.setupTotp(vars as TConfirmPasswordData),
    auto: false,
  },
  confirmTotp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.confirmTotp(vars as TConfirmTotpData),
    auto: false,
    onSuccess: refetchTwoFactor,
  },
  setupEmailOtp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.setupEmailOtp(vars as TConfirmPasswordData),
    auto: false,
  },
  confirmEmailOtp: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.confirmEmailOtp(vars as TConfirmEmailOtpData),
    auto: false,
    onSuccess: refetchTwoFactor,
  },
  disableTwoFactor: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.disableTwoFactor(vars as TDisableTwoFactorData),
    auto: false,
    onSuccess: refetchTwoFactor,
  },
  setPreferredTwoFactor: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.setPreferredTwoFactor(vars as TSetPreferredTwoFactorData),
    auto: false,
    onSuccess: refetchTwoFactor,
  },
  regenerateRecoveryCodes: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) =>
      authService.regenerateRecoveryCodes(vars as TConfirmPasswordData),
    auto: false,
    onSuccess: refetchTwoFactor,
  },
  /** Browsers that may skip the second step, and how long they stay remembered. */
  trustedDevices: {
    kind: "query" as const,
    fetch: () => authService.trustedDevices(),
    queryKey: () => authKeys.trustedDevices(),
    invalidateKey: authKeys.trustedDevices(),
  },
  setTrustedDeviceSettings: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.setTrustedDeviceSettings(vars as TTrustedDeviceSettingsData),
    auto: false,
    onSuccess: refetchTrustedDevices,
  },
  removeTrustedDevice: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      authService.removeTrustedDevice((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refetchTrustedDevices,
  },
  removeAllTrustedDevices: {
    kind: "mutation" as const,
    mutate: () => authService.removeAllTrustedDevices(),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refetchTrustedDevices,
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
