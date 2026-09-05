import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppConfig } from "../../../config";
import type { BusinessEntity, UserEntity } from "../../../common/base";
import {
  EmailService,
  EmailTemplateService,
} from "../../../common/email";

@Injectable()
export class BusinessEmailService {
  private readonly logger = new Logger(BusinessEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {}

  async sendBusinessCreatedEmail(input: {
    business: BusinessEntity;
    owner: UserEntity;
    password: string;
  }): Promise<void> {
    const { business, owner, password } = input;
    const app = this.config.getOrThrow<AppConfig>("app");
    const loginUrl = `${app.appUrl.replace(/\/$/, "")}/login`;
    const name = owner.firstName || "there";

    const html = this.templates.generateHTML({
      title: `${business.name} is ready`,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>Your business <strong>${escapeHtml(business.name)}</strong> has been created on ${escapeHtml(app.name)}.</p>
        <p>Subdomain: <code>${escapeHtml(business.subdomain ?? "—")}</code></p>
        <p><strong>Login email:</strong> ${escapeHtml(owner.email)}</p>
        <p><strong>Temporary password:</strong> <code>${escapeHtml(password)}</code></p>
        <p>Please change your password after signing in.</p>
      `,
      actionButton: { text: "Open app", url: loginUrl },
    });
    const text = this.templates.generateText({
      title: `${business.name} is ready`,
      greeting: `Hi ${name}`,
      content: `Your business "${business.name}" (${business.subdomain ?? "—"}) is ready.\nLogin: ${owner.email}\nPassword: ${password}\nSign in at ${loginUrl}`,
    });

    const ok = await this.email.send({
      to: owner.email,
      subject: `${business.name} · welcome to ${app.name}`,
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
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
