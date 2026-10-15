import { Injectable, Logger } from '@nestjs/common';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
} from '../../../email';
import { BaseUsersService } from '../../users/base-users.service';
import { NotificationEntity } from '../entities/notification.entity';

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly usersService: BaseUsersService,
    private readonly businessBranding: BusinessEmailBrandingService,
  ) {}

  async sendForNotification(
    notification: NotificationEntity,
  ): Promise<boolean> {
    const recipientId = notification.entityId ?? notification.recipientId;
    if (!recipientId) return false;
    const user = await this.usersService.findById(recipientId);
    if (!user?.email) return false;

    const displayName = `${user.firstName} ${user.lastName}`.trim();
    const branding = await this.businessBranding.forTenant(user.tenantId);
    const html = this.templates.generateHTML({
      ...branding,
      title: notification.title,
      greeting: displayName || undefined,
      content: `<p>${escapeHtml(notification.message)}</p>`,
    });
    const text = this.templates.generateText({
      ...branding,
      title: notification.title,
      greeting: displayName || undefined,
      content: notification.message,
    });

    const sent = await this.email.send({
      to: user.email,
      subject: notification.title,
      html,
      text,
    });

    if (!sent && !this.email.isEnabled()) {
      this.logger.debug(
        `Notification email recorded only for ${user.email} (mailer disabled)`,
      );
    }
    return sent;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
