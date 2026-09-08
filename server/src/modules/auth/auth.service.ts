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
  type TEmailLoginData,
  type TForgotPasswordData,
  type TLoginData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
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
import type { AuthSession } from "./types";

const EMAIL_ACK: IMessageResponse = {
  message: "If an account exists for that email, an OTP was sent.",
};

const FORGOT_ACK: IMessageResponse = {
  message: "If an account exists for that email, an OTP was sent.",
};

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
    return subdomain
      ? this.users.findByEmailAndLevel(email, EUserLevels.ADMIN, {
          withPassword: true,
        })
      : this.users.findByEmailExcludingLevel(email, EUserLevels.ADMIN, {
          withPassword: true,
        });
  }

  async emailLogin(
    input: TEmailLoginData,
  ): Promise<IOtpChallenge | IMessageResponse> {
    const user = await this.users.findByEmail(input.email);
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
    const user = await this.users.findByEmail(input.email);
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
   * Platform-owner "open business" — mints a session for the business's
   * ADMIN user so the platform owner lands on that business's tenant
   * dashboard, same as old Payback's impersonation.
   */
  async impersonateBusiness(businessId: string): Promise<AuthSession> {
    const business = await this.businesses.findById(businessId);
    if (!business?.tenantId) {
      throw new BadRequestException("Business not found");
    }
    const admin = await this.users.findAdminForTenant(business.tenantId);
    if (!admin || !admin.isActive) {
      throw new BadRequestException("Business has no active admin account");
    }
    return this.tokens.issueSession(admin);
  }

  /**
   * Business owner (SUPER_ADMIN) "open business" — mints a session for their
   * own business's ADMIN user, same as old Payback's `loginToMyBusiness`.
   */
  async impersonateOwnBusiness(currentUser: UserEntity): Promise<AuthSession> {
    if (!currentUser.tenantId) {
      throw new BadRequestException("No business associated with this account");
    }
    const business = await this.businesses.findByTenantId(currentUser.tenantId);
    if (!business?.tenantId) {
      throw new BadRequestException("Business not found");
    }
    const admin = await this.users.findAdminForTenant(business.tenantId);
    if (!admin || !admin.isActive) {
      throw new BadRequestException("Business has no active admin account");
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

  async me(userId: string): Promise<ILoginResponse["user"]> {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Unauthorized");
    }
    return this.tokens.buildAuthUser(user);
  }
}
