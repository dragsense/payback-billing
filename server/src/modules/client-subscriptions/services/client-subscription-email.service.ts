import { Injectable, Logger } from '@nestjs/common';
import type { UserEntity } from '../../../common/base';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
} from '../../../common/email';
import type { ClientEntity } from '../../clients/entities';
import type { ClientSubscriptionPlanEntity } from '../../client-subscription-plans/entities';

@Injectable()
export class ClientSubscriptionEmailService {
  private readonly logger = new Logger(ClientSubscriptionEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly businessBranding: BusinessEmailBrandingService,
  ) {}

  async sendActivated(input: {
    client: ClientEntity;
    owner: UserEntity;
    plan: ClientSubscriptionPlanEntity;
  }): Promise<void> {
    const { client, owner, plan } = input;
    const branding = await this.businessBranding.forTenant(client.tenantId);
    const loginUrl = `${branding.appUrl}/login`;
    const name = owner.firstName || 'there';

    const html = this.templates.generateHTML({
      ...branding,
      title: `${plan.title} subscription activated`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your subscription <strong>${escapeHtml(plan.title)}</strong> is now active.</p>
        <p>You can sign in anytime to manage your account.</p>
      `,
      actionButton: { text: 'Open portal', url: loginUrl },
    });
    const text = this.templates.generateText({
      ...branding,
      title: `${plan.title} subscription activated`,
      greeting: `Hi ${name}`,
      content: `Your subscription "${plan.title}" is now active.\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: `${plan.title} · subscription activated`,
      html,
      text,
    });
    if (ok) {
      this.logger.log(
        `Subscription activated email sent to ${owner.email} (${plan.id})`,
      );
    }
  }

  async sendCancelled(input: {
    client: ClientEntity;
    owner: UserEntity;
    plan?: ClientSubscriptionPlanEntity | null;
  }): Promise<void> {
    const { client, owner, plan } = input;
    const branding = await this.businessBranding.forTenant(client.tenantId);
    const loginUrl = `${branding.appUrl}/login`;
    const name = owner.firstName || 'there';
    const planNote = plan?.title ? ` (${plan.title})` : '';

    const html = this.templates.generateHTML({
      ...branding,
      title: 'Subscription cancelled',
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your subscription${escapeHtml(planNote)} has been cancelled.</p>
        <p>If this was unexpected, contact support or sign in to review your account.</p>
      `,
      actionButton: { text: 'Open portal', url: loginUrl },
    });
    const text = this.templates.generateText({
      ...branding,
      title: 'Subscription cancelled',
      greeting: `Hi ${name}`,
      content: `Your subscription${planNote} has been cancelled.\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: 'Subscription cancelled',
      html,
      text,
    });
    if (ok) {
      this.logger.log(`Subscription cancelled email sent to ${owner.email}`);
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
