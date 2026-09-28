import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppConfig } from "../../../config";
import { EmailService, EmailTemplateService } from "../../../common/email";
import type { BillingEntity } from "../entities";

function money(value: string | number, currency: string): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

@Injectable()
export class BillingEmailService {
  private readonly logger = new Logger(BillingEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {}

  /** Sent automatically once a billing is marked fully paid. */
  async sendPaid(billing: BillingEntity): Promise<void> {
    await this.send(billing, {
      subjectSuffix: "payment received",
      title: `Payment received — ${billing.title}`,
      intro: `We've received your payment for <strong>${escapeHtml(billing.title)}</strong>.`,
    });
  }

  /** Admin-triggered send, regardless of billing status. */
  async sendManual(billing: BillingEntity): Promise<void> {
    await this.send(billing, {
      subjectSuffix: "invoice",
      title: billing.title,
      intro: `Here's your invoice for <strong>${escapeHtml(billing.title)}</strong>.`,
    });
  }

  private async send(
    billing: BillingEntity,
    opts: { subjectSuffix: string; title: string; intro: string },
  ): Promise<void> {
    // The portal account behind the billed company — a company always has
    // one, so this only comes up empty when the relation wasn't loaded.
    const recipient = billing.company?.user;
    if (!recipient?.email) {
      this.logger.warn(`Billing ${billing.id}: no recipient email — skip send`);
      return;
    }

    const app = this.config.getOrThrow<AppConfig>("app");
    const detailUrl = `${app.appUrl.replace(/\/$/, "")}/billings/${billing.id}`;
    const name = recipient.firstName || "there";
    const amount = money(billing.amount, billing.billingCurrency);
    const due = new Date(billing.dueDate).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const html = this.templates.generateHTML({
      title: opts.title,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>${opts.intro}</p>
        <p>Amount: <strong>${escapeHtml(amount)}</strong><br/>Due date: ${escapeHtml(due)}</p>
      `,
      actionButton: { text: "View billing", url: detailUrl },
    });
    const text = this.templates.generateText({
      title: opts.title,
      greeting: `Hi ${name}`,
      content: `Amount: ${amount}\nDue date: ${due}\nView it at ${detailUrl}`,
    });

    const ok = await this.email.send({
      to: recipient.email,
      subject: `${billing.title} · ${opts.subjectSuffix}`,
      html,
      text,
    });
    if (ok) {
      this.logger.log(`Billing email sent to ${recipient.email} (${billing.id})`);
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
