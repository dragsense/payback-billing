import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EOtpPurpose } from '@payback-billing/contracts';
import type { UserEntity } from '../../../common/base';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
} from '../../../common/email';
import type { AppConfig, AuthConfig } from '../../../config';

/**
 * Auth OTP emails via shared EmailTemplateService.
 * Transport stays in common/email EmailService.
 */
@Injectable()
export class AuthMailService {
  private readonly logger = new Logger(AuthMailService.name);
  private readonly app: AppConfig;
  private readonly auth: AuthConfig;

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly businessBranding: BusinessEmailBrandingService,
    config: ConfigService,
  ) {
    this.app = config.getOrThrow<AppConfig>('app');
    this.auth = config.getOrThrow<AuthConfig>('auth');
  }

  async sendOtp(
    user: UserEntity,
    purpose: EOtpPurpose,
    code: string,
  ): Promise<void> {
    const title = otpTitle(purpose);
    const minutes = Math.max(1, Math.round(this.auth.otpTtlMs / 60_000));
    const safeCode = escapeHtml(code);
    const branding = await this.businessBranding.forTenant(user.tenantId);

    const html = this.templates.generateHTML({
      ...branding,
      title,
      greeting: `Hi ${user.firstName}`,
      content: `<p>Your code is:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:4px;margin:16px 0;">${safeCode}</p>
        <p>This code expires in ${minutes} minutes. Do not share it.</p>`,
      footerNote: 'If you did not request this, you can ignore this email.',
    });
    const text = this.templates.generateText({
      ...branding,
      title,
      greeting: `Hi ${user.firstName}`,
      content: `Your code is ${code}. It expires in ${minutes} minutes.`,
      footerNote: 'If you did not request this, you can ignore this email.',
    });

    const ok = await this.email.send({
      to: user.email,
      subject: `${title} · ${branding.appName ?? this.app.name}`,
      html,
      text,
    });
    if (!ok && this.email.isEnabled()) {
      this.logger.warn(`Failed to send OTP email to ${user.email}`);
    }
  }
}

function otpTitle(purpose: EOtpPurpose): string {
  switch (purpose) {
    case EOtpPurpose.EMAIL_LOGIN:
      return 'Your login code';
    case EOtpPurpose.PASSWORD_RESET:
      return 'Your password reset code';
    case EOtpPurpose.TWO_FACTOR:
      return 'Your sign-in verification code';
    case EOtpPurpose.TWO_FACTOR_SETUP:
      return 'Confirm your email for two-step sign-in';
    default:
      return 'Your verification code';
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
