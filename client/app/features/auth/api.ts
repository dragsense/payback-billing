import type {
  IAuthUser,
  ICsrfTokenResponse,
  ILoginResponse,
  IMessageResponse,
  IOtpChallenge,
  ITotpSetupResponse,
  ITrustedDevicesResponse,
  ITwoFactorStatus,
  ITwoFactorUpdateResponse,
  TConfirmEmailOtpData,
  TConfirmPasswordData,
  TConfirmTotpData,
  TDisableTwoFactorData,
  TEmailLoginData,
  TForgotPasswordData,
  TImpersonationExchangeData,
  TLoginData,
  TLoginResult,
  TResetPasswordWithOtpData,
  TSendTwoFactorEmailData,
  TSetPreferredTwoFactorData,
  TTrustedDeviceSettingsData,
  TVerifyOtpData,
  TVerifyTwoFactorData,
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

  /** A session — or, with two-factor on, the challenge for the second step. */
  login(body: TLoginData) {
    return this.post<TLoginResult>(body, undefined, "/login");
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

  /** A session — or the app step, when the user has an authenticator on. */
  verifyOtp(body: TVerifyOtpData) {
    return this.post<TLoginResult>(body, undefined, "/verify-otp");
  }

  /** Email the code of an open two-factor sign-in (first send or resend). */
  sendTwoFactorEmail(body: TSendTwoFactorEmailData) {
    return this.post<IOtpChallenge>(body, undefined, "/2fa/email");
  }

  verifyTwoFactor(body: TVerifyTwoFactorData) {
    return this.post<ILoginResponse>(body, undefined, "/2fa/verify");
  }

  twoFactorStatus() {
    return this.getSingle<ITwoFactorStatus>(undefined, "/2fa");
  }

  setupTotp(body: TConfirmPasswordData) {
    return this.post<ITotpSetupResponse>(body, undefined, "/2fa/totp/setup");
  }

  confirmTotp(body: TConfirmTotpData) {
    return this.post<ITwoFactorUpdateResponse>(
      body,
      undefined,
      "/2fa/totp/confirm",
    );
  }

  setupEmailOtp(body: TConfirmPasswordData) {
    return this.post<IOtpChallenge>(body, undefined, "/2fa/email/setup");
  }

  confirmEmailOtp(body: TConfirmEmailOtpData) {
    return this.post<ITwoFactorUpdateResponse>(
      body,
      undefined,
      "/2fa/email/confirm",
    );
  }

  disableTwoFactor(body: TDisableTwoFactorData) {
    return this.post<ITwoFactorStatus>(body, undefined, "/2fa/disable");
  }

  setPreferredTwoFactor(body: TSetPreferredTwoFactorData) {
    return this.patch<ITwoFactorStatus, TSetPreferredTwoFactorData>(
      body,
      undefined,
      "/2fa/preferred",
    );
  }

  regenerateRecoveryCodes(body: TConfirmPasswordData) {
    return this.post<ITwoFactorUpdateResponse>(
      body,
      undefined,
      "/2fa/recovery-codes",
    );
  }

  trustedDevices() {
    return this.getSingle<ITrustedDevicesResponse>(undefined, "/trusted-devices");
  }

  setTrustedDeviceSettings(body: TTrustedDeviceSettingsData) {
    return this.patch<ITrustedDevicesResponse, TTrustedDeviceSettingsData>(
      body,
      undefined,
      "/trusted-devices/settings",
    );
  }

  removeTrustedDevice(id: string) {
    return this.delete<IMessageResponse>(undefined, `/trusted-devices/${id}`);
  }

  removeAllTrustedDevices() {
    return this.delete<IMessageResponse>(undefined, "/trusted-devices");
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

  /** New-tab landing — trades the link token for an admin session on this host. */
  exchangeImpersonation(body: TImpersonationExchangeData) {
    return this.post<ILoginResponse>(body, undefined, "/impersonate/exchange");
  }

  fetchCsrfToken() {
    return this.getSingle<ICsrfTokenResponse>(undefined, "/csrf");
  }
}

export const authService = new AuthService();
