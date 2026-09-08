import type {
  IAuthUser,
  ICsrfTokenResponse,
  ILoginResponse,
  IMessageResponse,
  IOtpChallenge,
  TEmailLoginData,
  TForgotPasswordData,
  TLoginData,
  TResetPasswordWithOtpData,
  TVerifyOtpData,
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

  /** Platform owner "open business" — mints a session as that business's admin. */
  impersonate(businessId: string) {
    return this.post<ILoginResponse>({}, undefined, `/impersonate/${businessId}`);
  }

  /** Business owner "open business" — mints a session as their own business's admin. */
  impersonateMyBusiness() {
    return this.post<ILoginResponse>({}, undefined, "/impersonate-my-business");
  }

  fetchCsrfToken() {
    return this.getSingle<ICsrfTokenResponse>(undefined, "/csrf");
  }
}

export const authService = new AuthService();
