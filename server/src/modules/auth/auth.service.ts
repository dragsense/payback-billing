import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EAppMode,
  EOtpPurpose,
  EUserLevels,
  type ILoginResponse,
  type IMessageResponse,
  type IOtpChallenge,
  type ITwoFactorChallenge,
  type TEmailLoginData,
  type TForgotPasswordData,
  type TLoginData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
  type TResendOtpData,
  type TSendTwoFactorEmailData,
  type TVerifyTwoFactorData,
} from "@payback-billing/contracts";
import type { TenantConfig } from "../../config";
import {
  BaseBusinessService,
  BaseUsersService,
  type UserEntity,
} from "../../common/base";
import { RequestContext } from "../../common/context";
import { OtpService } from "./services/otp.service";
import { TokenService } from "./services/tokens.service";
import {
  TrustedDeviceService,
  type TDeviceInfo,
} from "./services/trusted-device.service";
import { TwoFactorService } from "./services/two-factor.service";
import type { AuthSession } from "./types";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: BaseUsersService,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly config: ConfigService,
    private readonly businesses: BaseBusinessService,
    private readonly twoFactor: TwoFactorService,
    private readonly trustedDevices: TrustedDeviceService,
  ) {}

  /**
   * Password sign-in. With two-factor on, the password alone gets only a
   * challenge — no tokens until `verifyTwoFactor`.
   */
  async login(
    input: TLoginData,
    trustedToken?: string,
  ): Promise<AuthSession | ITwoFactorChallenge> {
    const user = await this.resolveLoginUser(input.email);
    if (!user || !user.isActive) {
      throw new BadRequestException("Invalid email or password");
    }
    const ok = await user.comparePassword(input.password);
    if (!ok) {
      throw new BadRequestException("Invalid email or password");
    }
    // A remembered browser has already passed the second step.
    if (await this.trustedDevices.isTrusted(user.id, trustedToken)) {
      return this.tokens.issueSession(user);
    }
    const challenge = await this.twoFactor.startLogin(user);
    return challenge ?? this.tokens.issueSession(user);
  }

  /** Email the code for an open two-factor sign-in. */
  sendTwoFactorEmail(input: TSendTwoFactorEmailData): Promise<IOtpChallenge> {
    return this.twoFactor.sendLoginEmail(input.challengeId);
  }

  /**
   * Second step of a sign-in — the session is issued only here. Asked to,
   * it also remembers the browser (the token goes in a cookie).
   */
  async verifyTwoFactor(
    input: TVerifyTwoFactorData,
    device: TDeviceInfo,
  ): Promise<{
    session: AuthSession;
    trusted: { token: string; maxAgeMs: number } | null;
  }> {
    const user = await this.twoFactor.verifyLogin(input);
    const trusted = input.rememberDevice
      ? await this.trustedDevices.trust(user.id, device)
      : null;
    return { session: await this.tokens.issueSession(user), trusted };
  }

  /**
   * A business's SUPER_ADMIN and its paired ADMIN row share one email/
   * password (see `UserEntity.refUserId`), disambiguated by host: the
   * business's own domain resolves the ADMIN row, the main domain
   * resolves everything else. Only relevant in domain-tenant mode — other
   * modes have no domain concept, so the plain email lookup always
   * applies (unchanged behavior for existing single-tenant deployments).
   */
  private async resolveLoginUser(email: string): Promise<UserEntity | null> {
    const tenant = this.config.getOrThrow<TenantConfig>("tenant");
    if (tenant.appMode !== EAppMode.DOMAIN_TENANT) {
      return this.users.findByEmail(email, { withPassword: true });
    }
    const domain = RequestContext.get("domain");
    const opts = { withPassword: true };

    // The host gives the tenant — no domain is the platform's own site —
    // and email is unique within it (see `UserEntity`), so (email, tenantId)
    // is exactly one user.
    const business = domain
      ? await this.businesses.findByDomain(domain)
      : await this.businesses.findPlatform();
    if (!business?.tenantId) return null;
    return this.users.findByEmailInTenant(email, business.tenantId, opts);
  }

  async emailLogin(
    input: TEmailLoginData,
  ): Promise<IOtpChallenge | IMessageResponse> {
    const user = await this.resolveLoginUser(input.email);
    if (!user || !user.isActive) {
      return this.otp.decoyChallenge(EOtpPurpose.EMAIL_LOGIN);
    }
    return this.otp.createChallenge(user, EOtpPurpose.EMAIL_LOGIN);
  }

  /**
   * Forgot password — OTP only (no email link).
   * Returns a challenge when the account exists so the SPA can show the reset form.
   */
  async forgotPassword(
    input: TForgotPasswordData,
  ): Promise<IOtpChallenge | IMessageResponse> {
    const user = await this.resolveLoginUser(input.email);
    if (!user || !user.isActive) {
      return this.otp.decoyChallenge(EOtpPurpose.PASSWORD_RESET);
    }
    return this.otp.createChallenge(user, EOtpPurpose.PASSWORD_RESET);
  }

  async resetPasswordWithOtp(
    input: TResetPasswordWithOtpData,
  ): Promise<IMessageResponse> {
    const { user } = await this.otp.verifyChallenge({
      challengeId: input.challengeId,
      code: input.code,
      expectedPurpose: EOtpPurpose.PASSWORD_RESET,
    });
    await this.users.updatePassword(user.id, input.password);
    // A reset is a "my account may be compromised" moment — end every
    // session and forget remembered browsers.
    await this.tokens.revokeAllForUser(user.id);
    await this.trustedDevices.removeAll(user.id);
    return { message: "Password updated. You can sign in now." };
  }

  /**
   * Email-code sign-in. The code proves the inbox, which is all an
   * email-only second step would ask; a user with the app on still owes it.
   */
  async verifyOtp(
    input: TVerifyOtpData,
    trustedToken?: string,
  ): Promise<AuthSession | ITwoFactorChallenge> {
    const { user } = await this.otp.verifyChallenge({
      challengeId: input.challengeId,
      code: input.code,
      expectedPurpose: EOtpPurpose.EMAIL_LOGIN,
    });
    if (await this.trustedDevices.isTrusted(user.id, trustedToken)) {
      return this.tokens.issueSession(user);
    }
    const challenge = await this.twoFactor.startLoginAfterEmail(user);
    return challenge ?? this.tokens.issueSession(user);
  }

  /** Landing half of "open business" — runs on the business's own host. */
  async exchangeImpersonationToken(token: string): Promise<AuthSession> {
    const userId = await this.tokens.verifyImpersonationToken(token);
    const admin = await this.users.findById(userId);
    if (!admin || !admin.isActive || admin.level !== EUserLevels.ADMIN) {
      throw new UnauthorizedException(
        "This business has no active admin account",
      );
    }
    // On a business domain, the link must belong to that business.
    const hostTenantId = RequestContext.get("tenantId");
    if (typeof hostTenantId === "string" && hostTenantId !== admin.tenantId) {
      throw new UnauthorizedException(
        "This link belongs to a different business than this address",
      );
    }
    return this.tokens.issueSession(admin);
  }

  refresh(raw?: string): Promise<AuthSession> {
    return this.tokens.refresh(raw);
  }

  async logout(raw?: string): Promise<IMessageResponse> {
    await this.tokens.revokeByRawToken(raw);
    return { message: "Logged out" };
  }

  /** Revoke every session this user has, on every device. */
  async logoutAll(userId: string): Promise<IMessageResponse> {
    await this.tokens.revokeAllForUser(userId);
    return { message: "Logged out from all devices" };
  }

  /** New code for an open OTP challenge (login or password reset). */
  resendOtp(input: TResendOtpData): Promise<IOtpChallenge> {
    return this.otp.resendChallenge(input.challengeId);
  }

  async me(userId: string): Promise<ILoginResponse["user"]> {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Unauthorized");
    }
    return this.tokens.buildAuthUser(user);
  }
}
