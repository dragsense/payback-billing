import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppConfig } from "../../../config";
import type { UserEntity } from "../../../common/base";
import { EmailService, EmailTemplateService } from "../../../common/email";
import type { ClientEntity } from "../../clients/entities";
import type { ClientSubscriptionPlanEntity } from "../../client-subscription-plans/entities";

@Injectable()
export class ClientSubscriptionEmailService {
  private readonly logger = new Logger(ClientSubscriptionEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {}

  async sendActivated(input: {
    client: ClientEntity;
    owner: UserEntity;
    plan: ClientSubscriptionPlanEntity;
  }): Promise<void> {
    const { owner, plan } = input;
    const app = this.config.getOrThrow<AppConfig>("app");
    const loginUrl = `${app.appUrl.replace(/\/$/, "")}/login`;
    const name = owner.firstName || "there";

    const html = this.templates.generateHTML({
      title: `${plan.title} subscription activated`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your subscription <strong>${escapeHtml(plan.title)}</strong> is now active.</p>
        <p>You can sign in anytime to manage your account.</p>
      `,
      actionButton: { text: "Open portal", url: loginUrl },
    });
    const text = this.templates.generateText({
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
    const { owner, plan } = input;
    const app = this.config.getOrThrow<AppConfig>("app");
    const loginUrl = `${app.appUrl.replace(/\/$/, "")}/login`;
    const name = owner.firstName || "there";
    const planNote = plan?.title ? ` (${plan.title})` : "";

    const html = this.templates.generateHTML({
      title: "Subscription cancelled",
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your subscription${escapeHtml(planNote)} has been cancelled.</p>
        <p>If this was unexpected, contact support or sign in to review your account.</p>
      `,
      actionButton: { text: "Open portal", url: loginUrl },
    });
    const text = this.templates.generateText({
      title: "Subscription cancelled",
      greeting: `Hi ${name}`,
      content: `Your subscription${planNote} has been cancelled.\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: "Subscription cancelled",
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
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
