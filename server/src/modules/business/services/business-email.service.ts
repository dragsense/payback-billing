import { Injectable, Logger } from '@nestjs/common';
import type { BusinessEntity, UserEntity } from '../../../common/base';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
} from '../../../common/email';

@Injectable()
export class BusinessEmailService {
  private readonly logger = new Logger(BusinessEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly businessBranding: BusinessEmailBrandingService,
  ) {}

  async sendBusinessCreatedEmail(input: {
    business: BusinessEntity;
    owner: UserEntity;
    password: string;
  }): Promise<void> {
    const { business, owner, password } = input;
    const branding = this.businessBranding.forBusiness(business);
    const loginUrl = `${branding.appUrl}/login`;
    const name = owner.firstName || 'there';

    const html = this.templates.generateHTML({
      ...branding,
      title: `${business.name} is ready`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your business <strong>${escapeHtml(business.name)}</strong> is ready.</p>
        <p>Address: <code>${escapeHtml(business.domain ?? '—')}</code></p>
        <p><strong>Login email:</strong> ${escapeHtml(owner.email)}</p>
        <p><strong>Temporary password:</strong> <code>${escapeHtml(password)}</code></p>
        <p>Please change your password after signing in.</p>
      `,
      actionButton: { text: 'Open app', url: loginUrl },
    });
    const text = this.templates.generateText({
      ...branding,
      title: `${business.name} is ready`,
      greeting: `Hi ${name}`,
      content: `Your business "${business.name}" (${business.domain ?? '—'}) is ready.\nLogin: ${owner.email}\nPassword: ${password}\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: `${business.name} · welcome`,
      html,
      text,
    });
    if (ok) {
      this.logger.log(`Business created email sent to ${owner.email}`);
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
