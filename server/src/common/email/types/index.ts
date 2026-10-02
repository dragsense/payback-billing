/** Options for EmailService.send. */
export type SendEmailOptions = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  /** Files attached to the email (nodemailer attachment shape). */
  attachments?: {
    filename: string;
    content: string | Buffer;
    contentType?: string;
  }[];
};

/** Inputs for EmailTemplateService HTML/text generation. */
export type EmailTemplateOptions = {
  title: string;
  greeting?: string;
  content: string;
  actionButton?: {
    text: string;
    url: string;
  };
  footerNote?: string;
  appName?: string;
  appUrl?: string;
};
