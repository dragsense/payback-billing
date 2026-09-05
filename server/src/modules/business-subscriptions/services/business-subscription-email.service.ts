import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppConfig } from "../../../config";
import type { BusinessEntity, UserEntity } from "../../../common/base";
import {
  EmailService,
  EmailTemplateService,
} from "../../../common/email";
import type { SubscriptionEntity } from "../../subscriptions/entities";

@Injectable()
export class BusinessSubscriptionEmailService {
  private readonly logger = new Logger(BusinessSubscriptionEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {}

  async sendActivated(input: {
    business: BusinessEntity;
    owner: UserEntity;
    subscription: SubscriptionEntity;
  }): Promise<void> {
    const { business, owner, subscription } = input;
    const app = this.config.getOrThrow<AppConfig>("app");
    const loginUrl = `${app.appUrl.replace(/\/$/, "")}/login`;
    const name = owner.firstName || "there";

    const html = this.templates.generateHTML({
      title: `${business.name} subscription activated`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your business <strong>${escapeHtml(business.name)}</strong> subscription
        <strong>${escapeHtml(subscription.title)}</strong> is now active.</p>
        <p>You can sign in anytime to manage your account.</p>
      `,
      actionButton: { text: "Open app", url: loginUrl },
    });
    const text = this.templates.generateText({
      title: `${business.name} subscription activated`,
      greeting: `Hi ${name}`,
      content: `Your business "${business.name}" subscription "${subscription.title}" is now active.\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: `${business.name} · subscription activated`,
      html,
      text,
    });
    if (ok) {
      this.logger.log(
        `Subscription activated email sent to ${owner.email} (${business.id})`,
      );
    }
  }

  async sendCancelled(input: {
    business: BusinessEntity;
    owner: UserEntity;
    subscription?: SubscriptionEntity | null;
  }): Promise<void> {
    const { business, owner, subscription } = input;
    const app = this.config.getOrThrow<AppConfig>("app");
    const loginUrl = `${app.appUrl.replace(/\/$/, "")}/login`;
    const name = owner.firstName || "there";
    const plan = subscription?.title ? ` (${subscription.title})` : "";

    const html = this.templates.generateHTML({
      title: `${business.name} subscription cancelled`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your business <strong>${escapeHtml(business.name)}</strong> subscription${escapeHtml(plan)}
        has been cancelled.</p>
        <p>If this was unexpected, contact support or sign in to review your account.</p>
      `,
      actionButton: { text: "Open app", url: loginUrl },
    });
    const text = this.templates.generateText({
      title: `${business.name} subscription cancelled`,
      greeting: `Hi ${name}`,
      content: `Your business "${business.name}" subscription${plan} has been cancelled.\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: `${business.name} · subscription cancelled`,
      html,
      text,
    });
    if (ok) {
      this.logger.log(
        `Subscription cancelled email sent to ${owner.email} (${business.id})`,
      );
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
