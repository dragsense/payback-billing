/**
 * Auth feature ops.
 *
 * ```txt
 * ops/
 *   core.ts              authOpsCore + session cache helpers
 *   login.ts             / page pack
 *   email-login.ts       /email-login pack
 *   forgot-password.ts   /forgot-password pack
 *   reset-password.ts    /reset-password pack
 *   verify-otp.ts        /verify-otp pack
 *   two-factor.ts        /two-factor pack
 *   impersonate.ts       /auth/impersonate pack
 * ```
 *
 * Session user = React Query only (`authKeys.session` + useSession hooks).
 * Zustand lives in page packs via createOps / OpsProvider — not lib/store.
 */
export {
  authOpsCore,
  clearAuthCache,
  fetchSessionUser,
  applyLoginSession,
  applyImpersonationSession,
  invalidateAuthSession,
  type AppSession,
  type AuthOpsCore,
  type AuthOpName,
} from "./core";
export { loginPageOps } from "./login";
export { emailLoginPageOps } from "./email-login";
export { forgotPasswordPageOps } from "./forgot-password";
export { resetPasswordPageOps } from "./reset-password";
export { verifyOtpPageOps } from "./verify-otp";
export { twoFactorPageOps } from "./two-factor";
export { impersonatePageOps } from "./impersonate";
