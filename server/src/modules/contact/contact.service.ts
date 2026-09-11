import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  IMessageResponse,
  TCreateContactData,
} from "@payback-billing/contracts";
import { EmailService, EmailTemplateService } from "../../common/email";
import type { AppConfig, PlatformOwnerConfig } from "../../config";

const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Website lead form (Payback `ContactService`) — emails the submission to
 * `CONTACT_EMAIL`, else the platform owner.
 */
@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {}

  async submit(input: TCreateContactData): Promise<IMessageResponse> {
    const to =
      process.env.CONTACT_EMAIL ||
      this.config.getOrThrow<PlatformOwnerConfig>("platformOwner").email;
    const app = this.config.getOrThrow<AppConfig>("app");
    const name = `${input.firstName} ${input.lastName}`.trim();
    const rows: [string, string][] = [
      ["Name", name],
      ["Email", input.email],
      ["Phone", input.phone || "-"],
      ["Business", input.businessName || "-"],
      ["Plan", input.plan || "-"],
    ];

    const ok = await this.email.send({
      to,
      subject: `New contact: ${input.businessName || name} (${input.plan || "no plan"}) · ${app.name}`,
      html: this.templates.generateHTML({
        title: "New contact submission",
        greeting: "New lead received",
        content: `${rows
          .map(([label, value]) => `<p><b>${label}:</b> ${esc(value)}</p>`)
          .join("")}<p><b>Message:</b><br/>${esc(input.message || "-").replace(/\n/g, "<br/>")}</p>`,
      }),
      text: this.templates.generateText({
        title: "New contact submission",
        greeting: "New lead received",
        content: `${rows.map(([l, v]) => `${l}: ${v}`).join("\n")}\n\n${input.message || "-"}`,
      }),
    });

    if (!ok && this.email.isEnabled()) {
      this.logger.error(`Contact email failed for ${input.email}`);
      return { message: "Could not send your message. Please try again later." };
    }
    this.logger.log(`Contact submission from ${input.email}`);
    return { message: "Thanks — we'll be in touch shortly." };
  }
}
