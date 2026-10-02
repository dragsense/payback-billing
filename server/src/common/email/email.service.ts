import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import type { MailerConfig } from "../../config/mailer.config";
import { AppLoggerService } from "../logging";
import type { SendEmailOptions } from "./types";

/**
 * Transport-only mailer. Domain emails (OTP, billing, …) build bodies elsewhere
 * and call `send` with HTML/text from EmailTemplateService.
 */
@Injectable()
export class EmailService {
  private readonly transporter: Transporter;
  private readonly mailer: MailerConfig;

  constructor(
    config: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.mailer = config.getOrThrow<MailerConfig>("mailer");
    this.transporter = nodemailer.createTransport({
      host: this.mailer.host,
      port: this.mailer.port,
      secure: false,
      auth:
        this.mailer.user && this.mailer.pass
          ? { user: this.mailer.user, pass: this.mailer.pass }
          : undefined,
      ignoreTLS: true,
    });
  }

  isEnabled(): boolean {
    return this.mailer.enabled;
  }

  getDefaultFrom(): string {
    return this.mailer.from;
  }

  /**
   * Send HTML/text. When MAIL_ENABLED=false, logs and returns false without throwing.
   */
  async send(options: SendEmailOptions): Promise<boolean> {
    if (!this.isEnabled()) {
      this.logger.log(
        `Email skipped (MAIL_ENABLED≠true) → ${options.to}: ${options.subject}`,
        "EmailService",
      );
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: options.from ?? this.mailer.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
      });
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to send email to ${options.to}`,
        err instanceof Error ? err.stack : err,
        "EmailService",
      );
      return false;
    }
  }
}
