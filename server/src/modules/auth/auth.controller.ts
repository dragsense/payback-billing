import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import {
  emailLoginSchema,
  EUserLevels,
  forgotPasswordSchema,
  impersonationExchangeSchema,
  loginSchema,
  resetBusinessPasswordSchema,
  setUserPasswordSchema,
  resetPasswordWithOtpSchema,
  verifyOtpSchema,
  resendOtpSchema,
  type ICsrfTokenResponse,
  type IMessageResponse,
  type TEmailLoginData,
  type TForgotPasswordData,
  type TImpersonationExchangeData,
  type TLoginData,
  type TResetBusinessPasswordData,
  type TSetUserPasswordData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
  type TResendOtpData,
} from "@payback-billing/contracts";
import type { CookieOptions, Request, Response } from "express";
import type { AuthConfig } from "../../config";
import {
  CurrentUser,
  Public,
  RequireUserLevels,
  SkipBusinessAccess,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import {
  clearCsrfCookie,
  createCsrfToken,
  readCsrfCookie,
  setCsrfCookie,
} from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { AuthService } from "./auth.service";
import type { AuthSession } from "./types";

@ApiTags("Auth")
@ApiBearerAuth("access-token")
@ApiCookieAuth("access_token")
@Controller("auth")
export class AuthController {
  private readonly auth: AuthConfig;

  constructor(
    private readonly authService: AuthService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
  }

  @Public()
  @Get("csrf")
  csrf(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): ICsrfTokenResponse {
    const existing = readCsrfCookie(req);
    const token = existing ?? createCsrfToken();
    if (!existing) this.issueCsrf(res, token);
    return { csrfToken: token };
  }

  @Public()
  @Post("login")
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: TLoginData,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.login(body);
    this.setSessionCookies(res, session);
    const csrfToken = createCsrfToken();
    this.issueCsrf(res, csrfToken);
    return { ...session.response, csrfToken };
  }

  @Public()
  @Post("email-login")
  emailLogin(
    @Body(new ZodValidationPipe(emailLoginSchema)) body: TEmailLoginData,
  ) {
    return this.authService.emailLogin(body);
  }

  @Public()
  @Post("forgot-password")
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema))
    body: TForgotPasswordData,
  ) {
    return this.authService.forgotPassword(body);
  }

  @Public()
  @Post("reset-password")
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordWithOtpSchema))
    body: TResetPasswordWithOtpData,
  ) {
    return this.authService.resetPasswordWithOtp(body);
  }

  @Public()
  @Post("resend-otp")
  resendOtp(
    @Body(new ZodValidationPipe(resendOtpSchema)) body: TResendOtpData,
  ) {
    return this.authService.resendOtp(body);
  }

  @Public()
  @Post("verify-otp")
  async verifyOtp(
    @Body(new ZodValidationPipe(verifyOtpSchema)) body: TVerifyOtpData,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.verifyOtp(body);
    this.setSessionCookies(res, session);
    const csrfToken = createCsrfToken();
    this.issueCsrf(res, csrfToken);
    return { ...session.response, csrfToken };
  }

  @Public()
  @Post("refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = this.readRefreshCookie(req);
    const session = await this.authService.refresh(raw);
    this.setSessionCookies(res, session);
    const csrfToken = readCsrfCookie(req) ?? createCsrfToken();
    this.issueCsrf(res, csrfToken);
    return { ...session.response, csrfToken };
  }

  @SkipBusinessAccess()
  @Get("me")
  me(@CurrentUser() user: UserEntity) {
    return this.authService.me(user.id);
  }

  /**
   * Landing half of "open business": the new tab (on the business's own
   * host) trades the short-lived link token for an ADMIN session there.
   * Declared before `impersonate/:businessId` so it never hits that route.
   */
  @Public()
  @Post("impersonate/exchange")
  async exchangeImpersonation(
    @Body(new ZodValidationPipe(impersonationExchangeSchema))
    body: TImpersonationExchangeData,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.exchangeImpersonationToken(
      body.token,
    );
    this.setSessionCookies(res, session);
    const csrfToken = createCsrfToken();
    this.issueCsrf(res, csrfToken);
    return { ...session.response, csrfToken };
  }

  /** Platform owner "open business" — login link for that business's ADMIN. */
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Post("impersonate/:businessId")
  impersonate(@Param("businessId", new ParseUUIDPipe()) businessId: string) {
    return this.authService.impersonateBusiness(businessId);
  }

  /** Business owner "open business" — login link for their own business's ADMIN. */
  @RequireUserLevels(EUserLevels.SUPER_ADMIN)
  @Post("impersonate-my-business")
  impersonateMyBusiness(@CurrentUser() user: UserEntity) {
    return this.authService.impersonateOwnBusiness(user);
  }

  /**
   * Platform owner resets a business owner's password — the owner and its
   * paired subdomain ADMIN share one password, and both are signed out.
   */
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Post("businesses/:businessId/reset-password")
  resetBusinessPassword(
    @Param("businessId", new ParseUUIDPipe()) businessId: string,
    @Body(new ZodValidationPipe(resetBusinessPasswordSchema))
    body: TResetBusinessPasswordData,
  ): Promise<IMessageResponse> {
    return this.authService.resetBusinessOwnerPassword(
      businessId,
      body.newPassword,
    );
  }

  /**
   * An operator sets any single user's login password — a client's portal
   * user, a staff account, or one of their own admins. Addressed by user id,
   * so it serves every account type; the business-owner route above stays
   * separate because it also has to move the paired subdomain ADMIN.
   */
  @RequireUserLevels(
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
  )
  @Post("users/:userId/reset-password")
  setUserPassword(
    @Param("userId", new ParseUUIDPipe()) userId: string,
    @Body(new ZodValidationPipe(setUserPasswordSchema))
    body: TSetUserPasswordData,
  ): Promise<IMessageResponse> {
    return this.authService.setUserPassword(userId, body.newPassword);
  }

  @Public()
  @Post("logout")
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IMessageResponse> {
    const raw = this.readRefreshCookie(req);
    const result = await this.authService.logout(raw);
    this.clearSessionCookies(res);
    clearCsrfCookie(res, {
      cookieSecret: this.auth.cookieSecret,
      secure: this.auth.cookieSecure,
      publicServerPath: this.auth.publicServerPath,
    });
    return result;
  }

  /** Sign out of every device — revokes all refresh tokens, clears this one's cookies. */
  @SkipBusinessAccess()
  @Post("logout-all")
  async logoutAll(
    @CurrentUser() user: UserEntity,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IMessageResponse> {
    const result = await this.authService.logoutAll(user.id);
    this.clearSessionCookies(res);
    clearCsrfCookie(res, {
      cookieSecret: this.auth.cookieSecret,
      secure: this.auth.cookieSecure,
      publicServerPath: this.auth.publicServerPath,
    });
    return result;
  }

  private readRefreshCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, string> | undefined;
    return cookies?.[this.auth.refreshCookieName];
  }

  private accessCookieBase(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: "lax",
      secure: this.auth.cookieSecure,
      path: this.auth.accessCookiePath,
    };
  }

  private refreshCookieBase(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: "lax",
      secure: this.auth.cookieSecure,
      path: this.auth.refreshCookiePath,
    };
  }

  private setSessionCookies(res: Response, session: AuthSession) {
    res.cookie(this.auth.accessCookieName, session.accessToken, {
      ...this.accessCookieBase(),
      maxAge: this.auth.accessTtlSeconds * 1000,
    });
    res.cookie(this.auth.refreshCookieName, session.refreshToken, {
      ...this.refreshCookieBase(),
      maxAge: this.auth.refreshTtlSeconds * 1000,
    });
  }

  private clearSessionCookies(res: Response) {
    res.clearCookie(this.auth.accessCookieName, this.accessCookieBase());
    res.clearCookie(this.auth.refreshCookieName, this.refreshCookieBase());
  }

  private issueCsrf(res: Response, token: string) {
    setCsrfCookie(res, token, {
      cookieSecret: this.auth.cookieSecret,
      secure: this.auth.cookieSecure,
      publicServerPath: this.auth.publicServerPath,
    });
  }
}
