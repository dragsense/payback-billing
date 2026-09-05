import { registerAs } from "@nestjs/config";

export type MailerConfig = {
  /** When false, EmailService.send logs and returns false. */
  enabled: boolean;
  from: string;
  host: string;
  port: number;
  user?: string;
  pass?: string;
};

export default registerAs(
  "mailer",
  (): MailerConfig => ({
    enabled:
      process.env.MAIL_ENABLED === undefined
        ? true
        : process.env.MAIL_ENABLED === "true",
    from: process.env.MAIL_FROM || "noreply@localhost",
    host: process.env.MAIL_HOST || "mailpit",
    port: Number(process.env.MAIL_PORT || 1025),
    user: process.env.MAIL_USER || undefined,
    pass: process.env.MAIL_PASS || undefined,
  }),
);
