import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import {
  EOtpPurpose,
  type ILoginResponse,
  type IMessageResponse,
  type IOtpChallenge,
  type TEmailLoginData,
  type TForgotPasswordData,
  type TLoginData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
} from "@payback-billing/contracts";
import { BaseUsersService } from "../../common/base";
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
  ) {}

  async login(input: TLoginData): Promise<AuthSession> {
    const user = await this.users.findByEmail(input.email, {
      withPassword: true,
    });
    if (!user || !user.isActive) {
      throw new BadRequestException("Invalid email or password");
    }
    const ok = await user.comparePassword(input.password);
    if (!ok) {
      throw new BadRequestException("Invalid email or password");
    }
    return this.tokens.issueSession(user);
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

  refresh(raw?: string): Promise<AuthSession> {
    return this.tokens.refresh(raw);
  }

  async logout(raw?: string): Promise<IMessageResponse> {
    await this.tokens.revokeByRawToken(raw);
    return { message: "Logged out" };
  }

  me(userId: string): Promise<ILoginResponse["user"]> {
    return this.users.findById(userId).then((user) => {
      if (!user || !user.isActive) {
        throw new UnauthorizedException("Unauthorized");
      }
      return {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        level: user.level,
        isActive: user.isActive,
      };
    });
  }
}
