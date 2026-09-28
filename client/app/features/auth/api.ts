import type {
  IAuthUser,
  ICsrfTokenResponse,
  IImpersonationLink,
  ILoginResponse,
  IMessageResponse,
  IOtpChallenge,
  TEmailLoginData,
  TForgotPasswordData,
  TImpersonationExchangeData,
  TLoginData,
  TResetBusinessPasswordData,
  TSetUserPasswordData,
  TResetPasswordWithOtpData,
  TVerifyOtpData,
  TResendOtpData,
} from "@payback-billing/contracts";
import { BaseService } from "../../lib/api";

class AuthService extends BaseService<
  IAuthUser,
  Record<string, unknown>
> {
  constructor() {
    super("/auth");
  }

  login(body: TLoginData) {
    return this.post<ILoginResponse>(body, undefined, "/login");
  }

  emailLogin(body: TEmailLoginData) {
    return this.post<IOtpChallenge | IMessageResponse>(
      body,
      undefined,
      "/email-login",
    );
  }

  forgotPassword(body: TForgotPasswordData) {
    return this.post<IOtpChallenge | IMessageResponse>(
      body,
      undefined,
      "/forgot-password",
    );
  }

  resetPasswordWithOtp(body: TResetPasswordWithOtpData) {
    return this.post<IMessageResponse>(body, undefined, "/reset-password");
  }

  verifyOtp(body: TVerifyOtpData) {
    return this.post<ILoginResponse>(body, undefined, "/verify-otp");
  }

  me() {
    return this.getSingle<IAuthUser>(undefined, "/me");
  }

  refresh() {
    return this.post<ILoginResponse>({}, undefined, "/refresh");
  }

  logout() {
    return this.post<IMessageResponse>({}, undefined, "/logout");
  }

  /** Revoke every session this user has, on every device. */
  logoutAll() {
    return this.post<IMessageResponse>({}, undefined, "/logout-all");
  }

  /** New code for an open OTP challenge (login or password reset). */
  resendOtp(body: TResendOtpData) {
    return this.post<IOtpChallenge>(body, undefined, "/resend-otp");
  }

  /** Platform owner "open business" — login link for that business's admin. */
  impersonate(businessId: string) {
    return this.post<IImpersonationLink>(
      {},
      undefined,
      `/impersonate/${businessId}`,
    );
  }

  /** Platform owner resets a business owner's login password. */
  resetBusinessPassword(businessId: string, body: TResetBusinessPasswordData) {
    return this.post<IMessageResponse>(
      body,
      undefined,
      `/businesses/${businessId}/reset-password`,
    );
  }

  /** An operator sets one account's login password, addressed by user id. */
  setUserPassword(userId: string, body: TSetUserPasswordData) {
    return this.post<IMessageResponse>(
      body,
      undefined,
      `/users/${userId}/reset-password`,
    );
  }

  /** Business owner "open business" — login link for their own business's admin. */
  impersonateMyBusiness() {
    return this.post<IImpersonationLink>(
      {},
      undefined,
      "/impersonate-my-business",
    );
  }

  /** New-tab landing — trades the link token for an admin session on this host. */
  exchangeImpersonation(body: TImpersonationExchangeData) {
    return this.post<ILoginResponse>(body, undefined, "/impersonate/exchange");
  }

  fetchCsrfToken() {
    return this.getSingle<ICsrfTokenResponse>(undefined, "/csrf");
  }
}

export const authService = new AuthService();
