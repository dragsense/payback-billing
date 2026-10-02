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
  type IImpersonationLink,
  type ILoginResponse,
  type IMessageResponse,
  type IOtpChallenge,
  type TEmailLoginData,
  type TForgotPasswordData,
  type TLoginData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
  type TResendOtpData,
} from "@payback-billing/contracts";
import type { AppConfig, TenantConfig } from "../../config";
import {
  BaseBusinessService,
  BaseUsersService,
  type UserEntity,
} from "../../common/base";
import { RequestContext } from "../../common/context";
import { OtpService } from "./services/otp.service";
import { TokenService } from "./services/tokens.service";
import type { AuthSession } from "./types";

const EMAIL_ACK: IMessageResponse = {
  message: "If an account exists for that email, an OTP was sent.",
};

const FORGOT_ACK: IMessageResponse = {
  message: "If an account exists for that email, an OTP was sent.",
};

/** SPA page that exchanges the token — mirrors client `PUBLIC_ROUTES.IMPERSONATE`. */
const IMPERSONATE_PAGE_PATH = "/auth/impersonate";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: BaseUsersService,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly config: ConfigService,
    private readonly businesses: BaseBusinessService,
  ) {}

  async login(input: TLoginData): Promise<AuthSession> {
    const user = await this.resolveLoginUser(input.email);
    if (!user || !user.isActive) {
      throw new BadRequestException("Invalid email or password");
    }
    const ok = await user.comparePassword(input.password);
    if (!ok) {
      throw new BadRequestException("Invalid email or password");
    }
    return this.tokens.issueSession(user);
  }

  /**
   * A business's SUPER_ADMIN and its paired ADMIN row share one email/
   * password (see `UserEntity.refUserId`), disambiguated by host: the
   * business's own subdomain resolves the ADMIN row, the main domain
   * resolves everything else. Only relevant in subdomain-tenant mode — other
   * modes have no subdomain concept, so the plain email lookup always
   * applies (unchanged behavior for existing single-tenant deployments).
   */
  private async resolveLoginUser(email: string): Promise<UserEntity | null> {
    const tenant = this.config.getOrThrow<TenantConfig>("tenant");
    if (tenant.appMode !== EAppMode.SUBDOMAIN_TENANT) {
      return this.users.findByEmail(email, { withPassword: true });
    }
    const subdomain = RequestContext.get("subdomain");
    const opts = { withPassword: true };

    if (!subdomain) {
      // Main domain: users without a tenant first (platform owner, business
      // owners), then the previous non-ADMIN lookup for tenant users.
      return (
        (await this.users.findByEmailInTenant(email, null, opts)) ??
        this.users.findByEmailExcludingLevel(email, EUserLevels.ADMIN, opts)
      );
    }

    // Business subdomain: the host gives the tenant; email is unique within
    // it (see `UserEntity`), so (email, tenantId) is exactly one user.
    const business = await this.businesses.findByDomain(subdomain);
    if (!business?.tenantId) return null;
    return this.users.findByEmailInTenant(email, business.tenantId, opts);
  }

  async emailLogin(
    input: TEmailLoginData,
  ): Promise<IOtpChallenge | IMessageResponse> {
    const user = await this.resolveLoginUser(input.email);
    if (!user || !user.isActive) return EMAIL_ACK;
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
    if (!user || !user.isActive) return FORGOT_ACK;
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
    return { message: "Password updated. You can sign in now." };
  }

  async verifyOtp(input: TVerifyOtpData): Promise<AuthSession> {
    const { user } = await this.otp.verifyChallenge({
      challengeId: input.challengeId,
      code: input.code,
      expectedPurpose: EOtpPurpose.EMAIL_LOGIN,
    });
    return this.tokens.issueSession(user);
  }

  /**
   * Platform-owner "open business" — a login link for the business's ADMIN
   * user, same as old Payback's `loginToBusiness`. The caller's own session
   * is untouched; the link is opened in a new tab.
   */
  async impersonateBusiness(businessId: string): Promise<IImpersonationLink> {
    const business = await this.businesses.findById(businessId);
    if (!business?.tenantId) {
      throw new BadRequestException("Business not found");
    }
    return this.buildImpersonationLink(business);
  }

  /**
   * Business owner (SUPER_ADMIN) "open business" — a login link for their
   * own business's ADMIN user, same as old Payback's `loginToMyBusiness`.
   */
  async impersonateOwnBusiness(
    currentUser: UserEntity,
  ): Promise<IImpersonationLink> {
    // Owners carry no tenant, so the business is found by its owner id.
    const business = await this.businesses.findByUserId(currentUser.id);
    if (!business?.tenantId) {
      throw new BadRequestException("Business not found for current user");
    }
    return this.buildImpersonationLink(business);
  }

  /**
   * Platform owner sets a business owner's login password — no current
   * password, no OTP. The paired ADMIN row moves with it, and every session
   * either account holds is revoked so the old password can't stay alive.
   */
  async resetBusinessOwnerPassword(
    businessId: string,
    newPassword: string,
  ): Promise<IMessageResponse> {
    const business = await this.businesses.findById(businessId);
    if (!business?.userId) {
      throw new BadRequestException("Business not found");
    }
    const owner = await this.users.findById(business.userId);
    if (!owner || owner.level !== EUserLevels.SUPER_ADMIN) {
      throw new BadRequestException("Business owner not found");
    }
    const changed = await this.users.updatePasswordWithPaired(
      owner.id,
      newPassword,
    );
    await Promise.all(changed.map((id) => this.tokens.revokeAllForUser(id)));
    return { message: "Business owner password updated" };
  }

  /**
   * Same thing for any single account, addressed by user id: a client's portal
   * user, a staff member, an admin. Goes through `updatePasswordWithPaired`
   * too, so if the target happens to have a paired row it still moves with it,
   * and every session the account holds is revoked.
   */
  async setUserPassword(
    userId: string,
    newPassword: string,
  ): Promise<IMessageResponse> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new BadRequestException("User not found");
    }
    const changed = await this.users.updatePasswordWithPaired(
      user.id,
      newPassword,
    );
    await Promise.all(changed.map((id) => this.tokens.revokeAllForUser(id)));
    return { message: "Password updated" };
  }

  /** Landing half of "open business" — runs on the business's own host. */
  async exchangeImpersonationToken(token: string): Promise<AuthSession> {
    const userId = await this.tokens.verifyImpersonationToken(token);
    const admin = await this.users.findById(userId);
    if (!admin || !admin.isActive || admin.level !== EUserLevels.ADMIN) {
      throw new UnauthorizedException("Invalid or expired impersonation token");
    }
    // On a business subdomain, the link must belong to that business.
    const hostTenantId = RequestContext.get("tenantId");
    if (typeof hostTenantId === "string" && hostTenantId !== admin.tenantId) {
      throw new UnauthorizedException("Invalid or expired impersonation token");
    }
    return this.tokens.issueSession(admin);
  }

  /**
   * Old Payback's `generateBusinessLoginUrl`: the link points at the
   * business's own portal — its subdomain or custom domain — so the new tab
   * gets its own (host-only) session cookies and the caller stays signed in
   * as themselves.
   */
  private async buildImpersonationLink(business: {
    tenantId: string | null;
    userId?: string | null;
    domain?: string | null;
  }): Promise<IImpersonationLink> {
    // The owner's paired ADMIN in this business's tenant, as old Payback did.
    const admin =
      business.tenantId && business.userId
        ? await this.users.findPairedAdmin(business.userId, business.tenantId)
        : null;
    if (!admin || !admin.isActive) {
      throw new BadRequestException("Business has no active admin account");
    }

    const domain = business.domain?.trim().toLowerCase();
    if (!domain) {
      throw new BadRequestException(
        "Business does not have a domain configured",
      );
    }

    // The business's own portal, as old Payback did: `acme` →
    // `acme.<PLATFORM_DOMAIN>`, a custom domain used whole. Protocol, port and
    // path come from APP_URL.
    const { appUrl } = this.config.getOrThrow<AppConfig>("app");
    const { platformDomain } = this.config.getOrThrow<TenantConfig>("tenant");
    const url = new URL(`${appUrl.replace(/\/$/, "")}${IMPERSONATE_PAGE_PATH}`);
    url.hostname = domain.includes(".") ? domain : `${domain}.${platformDomain}`;
    url.searchParams.set(
      "token",
      await this.tokens.signImpersonationToken(admin.id),
    );
    return { redirectUrl: url.toString() };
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
