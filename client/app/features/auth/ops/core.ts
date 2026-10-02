/**
 * Auth ops catalog — login / email-login / verify-otp / forgot / reset.
 * Session lives in React Query only (`authKeys.session` via useSession).
 * Page packs pick from here via pickOps — not a separate UI store.
 */
import type {
  IAuthUser,
  IImpersonationLink,
  ILoginResponse,
  IMessageResponse,
  IOtpChallenge,
  TEmailLoginData,
  TForgotPasswordData,
  TLoginData,
  TResetBusinessPasswordData,
  TSetUserPasswordData,
  TResetPasswordWithOtpData,
  TVerifyOtpData,
  TResendOtpData,
} from "@payback-billing/contracts";
import { markRefreshUnavailable, setCsrfToken } from "~/lib/api";
import { queryClient } from "~/lib/query";
import { opT } from "~/locales";
import { invalidateQueriesKey, type OpConfig } from "~/ops";
import { authService } from "../api";
import { ResetBusinessPasswordModal } from "../form/reset-business-password-modal";
import { SetUserPasswordModal } from "../form/set-user-password-modal";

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

/**
 * "Open business" link lives on the business's own host, so a new tab gets
 * its own session and this tab stays signed in as the caller (old Payback
 * behavior). Popup blocked → same-tab fallback (this tab's host cookies are
 * still untouched, so Back returns to the caller's session).
 */
function openImpersonationLink({ redirectUrl }: IImpersonationLink) {
  // New tab only, as old Payback did — the current window keeps its session.
  // No "noopener" feature: with it `window.open` always returns null, so the
  // opener is cut by hand instead.
  const tab = window.open(redirectUrl, "_blank");
  if (tab) tab.opener = null;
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
  /** Platform owner "open business" — no form, confirm + direct action. */
  impersonateBusiness: {
    kind: "mutation" as const,
    toast: false as const,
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
      openImpersonationLink(result as IImpersonationLink);
    },
    onError: (error: Error) => {
      console.error("[auth.impersonateBusiness]", error.message);
    },
  },
  /**
   * Platform owner resets a business owner's password — the modal collects
   * the new password; the server signs that owner out everywhere.
   */
  resetBusinessPassword: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) => {
      const { businessId, ...body } = vars as TResetBusinessPasswordData & {
        businessId: string;
      };
      return authService.resetBusinessPassword(businessId, body);
    },
    component: ResetBusinessPasswordModal,
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.resetBusinessPassword]", error.message);
    },
  },
  /**
   * An operator sets one account's login password — the client detail page's
   * portal user, a staff account. Opened with `{ userId, email }`; the server
   * signs that account out everywhere.
   */
  setUserPassword: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: (vars: unknown) => {
      const { userId, ...body } = vars as TSetUserPasswordData & {
        userId: string;
      };
      return authService.setUserPassword(userId, body);
    },
    component: SetUserPasswordModal,
    auto: true,
    onError: (error: Error) => {
      console.error("[auth.setUserPassword]", error.message);
    },
  },
  /** Business owner "open business" — no form, confirm + direct action. */
  impersonateMyBusiness: {
    kind: "mutation" as const,
    toast: false as const,
    mutate: () => authService.impersonateMyBusiness(),
    confirm: {
      tone: "default" as const,
      title: () => opT("dashboard.owner.openBusiness.confirmTitle"),
      description: () => opT("dashboard.owner.openBusiness.confirmDescription"),
      confirmLabel: () => opT("dashboard.owner.openBusiness.confirmLabel"),
    },
    auto: false,
    onSuccess: (result: unknown) => {
      openImpersonationLink(result as IImpersonationLink);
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
