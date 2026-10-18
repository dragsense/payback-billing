import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import {
  emailLoginSchema,
  forgotPasswordSchema,
  impersonationExchangeSchema,
  loginSchema,
  resetPasswordWithOtpSchema,
  verifyOtpSchema,
  resendOtpSchema,
  confirmEmailOtpSchema,
  confirmPasswordSchema,
  confirmTotpSchema,
  disableTwoFactorSchema,
  sendTwoFactorEmailSchema,
  setPreferredTwoFactorSchema,
  verifyTwoFactorSchema,
  trustedDeviceSettingsSchema,
  type ITrustedDevicesResponse,
  type TTrustedDeviceSettingsData,
  type IOtpChallenge,
  type ITotpSetupResponse,
  type ITwoFactorChallenge,
  type ITwoFactorStatus,
  type ITwoFactorUpdateResponse,
  type TConfirmEmailOtpData,
  type TConfirmPasswordData,
  type TConfirmTotpData,
  type TDisableTwoFactorData,
  type TSendTwoFactorEmailData,
  type TSetPreferredTwoFactorData,
  type TVerifyTwoFactorData,
  type ICsrfTokenResponse,
  type IMessageResponse,
  type TEmailLoginData,
  type TForgotPasswordData,
  type TImpersonationExchangeData,
  type TLoginData,
  type TResetPasswordWithOtpData,
  type TVerifyOtpData,
  type TResendOtpData,
} from "@payback-billing/contracts";
import type { CookieOptions, Request, Response } from "express";
import type { AuthConfig } from "../../config";
import {
  CurrentUser,
  Public,
  SkipBusinessAccess,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import {
  clearCsrfCookie,
  createCsrfToken,
  RateLimit,
  readCsrfCookie,
  setCsrfCookie,
} from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { AuthService } from "./auth.service";
import { TrustedDeviceService } from "./services/trusted-device.service";
import { TwoFactorService } from "./services/two-factor.service";
import type { AuthSession } from "./types";

/** httpOnly token of a remembered browser (see `TrustedDeviceService`). */
const TRUSTED_DEVICE_COOKIE = "trusted_device";

@ApiTags("Auth")
@ApiBearerAuth("access-token")
@ApiCookieAuth("access_token")
@Controller("auth")
export class AuthController {
  private readonly auth: AuthConfig;

  constructor(
    private readonly authService: AuthService,
    private readonly twoFactor: TwoFactorService,
    private readonly trustedDeviceService: TrustedDeviceService,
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
  @RateLimit(
    { limit: 10, windowSec: 900, by: "email" },
    { limit: 30, windowSec: 900, by: "ip" },
  )
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: TLoginData,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.sessionOrChallenge(
      res,
      await this.authService.login(body, this.readTrustedCookie(req)),
    );
  }

  /** Email the code of an open two-factor sign-in (first send or resend). */
  @Public()
  @Post("2fa/email")
  @RateLimit(
    { limit: 10, windowSec: 900, by: "ip" },
  )
  sendTwoFactorEmail(
    @Body(new ZodValidationPipe(sendTwoFactorEmailSchema))
    body: TSendTwoFactorEmailData,
  ): Promise<IOtpChallenge> {
    return this.authService.sendTwoFactorEmail(body);
  }

  /** Second step of a sign-in — the only place it turns into a session. */
  @Public()
  @Post("2fa/verify")
  @RateLimit(
    { limit: 20, windowSec: 900, by: "ip" },
  )
  async verifyTwoFactor(
    @Body(new ZodValidationPipe(verifyTwoFactorSchema))
    body: TVerifyTwoFactorData,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { session, trusted } = await this.authService.verifyTwoFactor(body, {
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
    });
    if (trusted) {
      res.cookie(TRUSTED_DEVICE_COOKIE, trusted.token, {
        ...this.refreshCookieBase(),
        maxAge: trusted.maxAgeMs,
      });
    }
    return this.sessionOrChallenge(res, session);
  }

  // ─── Own two-factor settings ───────────────────────────────────────────

  @SkipBusinessAccess()
  @Get("2fa")
  twoFactorStatus(@CurrentUser() user: UserEntity): Promise<ITwoFactorStatus> {
    return this.twoFactor.status(user.id);
  }

  @SkipBusinessAccess()
  @Post("2fa/totp/setup")
  setupTotp(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(confirmPasswordSchema)) body: TConfirmPasswordData,
  ): Promise<ITotpSetupResponse> {
    return this.twoFactor.setupTotp(user, body.currentPassword);
  }

  @SkipBusinessAccess()
  @Post("2fa/totp/confirm")
  confirmTotp(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(confirmTotpSchema)) body: TConfirmTotpData,
  ): Promise<ITwoFactorUpdateResponse> {
    return this.twoFactor.confirmTotp(user, body.code);
  }

  @SkipBusinessAccess()
  @Post("2fa/email/setup")
  setupEmailOtp(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(confirmPasswordSchema)) body: TConfirmPasswordData,
  ): Promise<IOtpChallenge> {
    return this.twoFactor.setupEmailOtp(user, body.currentPassword);
  }

  @SkipBusinessAccess()
  @Post("2fa/email/confirm")
  confirmEmailOtp(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(confirmEmailOtpSchema)) body: TConfirmEmailOtpData,
  ): Promise<ITwoFactorUpdateResponse> {
    return this.twoFactor.confirmEmailOtp(user, body);
  }

  @SkipBusinessAccess()
  @Post("2fa/disable")
  disableTwoFactor(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(disableTwoFactorSchema)) body: TDisableTwoFactorData,
  ): Promise<ITwoFactorStatus> {
    return this.twoFactor.disable(user, body.method, body.currentPassword);
  }

  @SkipBusinessAccess()
  @Patch("2fa/preferred")
  setPreferredTwoFactor(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(setPreferredTwoFactorSchema))
    body: TSetPreferredTwoFactorData,
  ): Promise<ITwoFactorStatus> {
    return this.twoFactor.setPreferred(user.id, body.method);
  }

  @SkipBusinessAccess()
  @Post("2fa/recovery-codes")
  regenerateRecoveryCodes(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(confirmPasswordSchema)) body: TConfirmPasswordData,
  ): Promise<ITwoFactorUpdateResponse> {
    return this.twoFactor.regenerateRecoveryCodes(user, body.currentPassword);
  }

  // ─── Remembered devices ────────────────────────────────────────────────

  @SkipBusinessAccess()
  @Get("trusted-devices")
  trustedDevices(
    @CurrentUser() user: UserEntity,
    @Req() req: Request,
  ): Promise<ITrustedDevicesResponse> {
    return this.trustedDeviceService.list(user.id, this.readTrustedCookie(req));
  }

  @SkipBusinessAccess()
  @Patch("trusted-devices/settings")
  async setTrustedDeviceSettings(
    @CurrentUser() user: UserEntity,
    @Req() req: Request,
    @Body(new ZodValidationPipe(trustedDeviceSettingsSchema))
    body: TTrustedDeviceSettingsData,
  ): Promise<ITrustedDevicesResponse> {
    await this.trustedDeviceService.setRememberDays(user, body.rememberDays);
    return this.trustedDeviceService.list(user.id, this.readTrustedCookie(req));
  }

  @SkipBusinessAccess()
  @Delete("trusted-devices/:id")
  removeTrustedDevice(
    @CurrentUser() user: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.trustedDeviceService.remove(user.id, id);
  }

  @SkipBusinessAccess()
  @Delete("trusted-devices")
  removeAllTrustedDevices(
    @CurrentUser() user: UserEntity,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IMessageResponse> {
    res.clearCookie(TRUSTED_DEVICE_COOKIE, this.refreshCookieBase());
    return this.trustedDeviceService.removeAll(user.id);
  }

  @Public()
  @Post("email-login")
  @RateLimit(
    { limit: 5, windowSec: 900, by: "email" },
    { limit: 20, windowSec: 3600, by: "ip" },
  )
  emailLogin(
    @Body(new ZodValidationPipe(emailLoginSchema)) body: TEmailLoginData,
  ) {
    return this.authService.emailLogin(body);
  }

  @Public()
  @Post("forgot-password")
  @RateLimit(
    { limit: 5, windowSec: 900, by: "email" },
    { limit: 20, windowSec: 3600, by: "ip" },
  )
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema))
    body: TForgotPasswordData,
  ) {
    return this.authService.forgotPassword(body);
  }

  @Public()
  @Post("reset-password")
  @RateLimit(
    { limit: 20, windowSec: 900, by: "ip" },
  )
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordWithOtpSchema))
    body: TResetPasswordWithOtpData,
  ) {
    return this.authService.resetPasswordWithOtp(body);
  }

  @Public()
  @Post("resend-otp")
  @RateLimit(
    { limit: 10, windowSec: 900, by: "ip" },
  )
  resendOtp(
    @Body(new ZodValidationPipe(resendOtpSchema)) body: TResendOtpData,
  ) {
    return this.authService.resendOtp(body);
  }

  @Public()
  @Post("verify-otp")
  @RateLimit(
    { limit: 20, windowSec: 900, by: "ip" },
  )
  async verifyOtp(
    @Body(new ZodValidationPipe(verifyOtpSchema)) body: TVerifyOtpData,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.sessionOrChallenge(
      res,
      await this.authService.verifyOtp(body, this.readTrustedCookie(req)),
    );
  }

  @Public()
  @Post("refresh")
  @RateLimit(
    { limit: 60, windowSec: 60, by: "ip" },
  )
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
   * The link itself is minted by the business routes.
   */
  @Public()
  @Post("impersonate/exchange")
  @RateLimit(
    { limit: 20, windowSec: 900, by: "ip" },
  )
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

  /** A challenge sets no cookies — it is not a session. */
  private sessionOrChallenge(
    res: Response,
    result: AuthSession | ITwoFactorChallenge,
  ) {
    if ("twoFactorRequired" in result) return result;
    this.setSessionCookies(res, result);
    const csrfToken = createCsrfToken();
    this.issueCsrf(res, csrfToken);
    return { ...result.response, csrfToken };
  }

  private readTrustedCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, string> | undefined;
    return cookies?.[TRUSTED_DEVICE_COOKIE];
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
