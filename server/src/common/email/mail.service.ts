import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { AppLoggerService } from "../logging";

@Injectable()
export class MailService {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(
    config: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    const host = config.get<string>("MAIL_HOST", "mailpit");
    const port = Number(config.get("MAIL_PORT", 1025));
    this.from = config.get<string>("MAIL_FROM", "noreply@localhost");
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
    });
  }

  async sendOtp(to: string, code: string): Promise<void> {
    const subject = "Your login code";
    const text = `Your payback-billing login code is ${code}. It expires in a few minutes.`;
    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
      });
    } catch (err) {
      this.logger.error(
        `Failed to send OTP to ${to}`,
        err instanceof Error ? err.stack : err,
        "MailService",
      );
      throw err;
    }
  }
}
