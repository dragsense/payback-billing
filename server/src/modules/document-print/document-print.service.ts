import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RequestContext } from '../../common/context';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
} from '../../common/email';
import { CompaniesService } from '../companies';
import {
  escapeHtml,
  renderDocument,
  type TPrintDocument,
  type TPrintParty,
} from './lib/render-document';

/** A document without who issued it — the business is filled in here. */
export type TPrintInput = Omit<TPrintDocument, 'from'>;

/** How a company is printed as a party. */
export function partyOf(company: {
  companyName?: string | null;
  companyAddress?: string | null;
  companyPhoneNumber?: string | null;
  ntn?: string | null;
  strn?: string | null;
  user?: { fullName?: string | null } | null;
}): TPrintParty {
  return {
    name: company.companyName || company.user?.fullName || '',
    address: company.companyAddress ?? null,
    phone: company.companyPhoneNumber ?? null,
    ntn: company.ntn ?? null,
    strn: company.strn ?? null,
  };
}

const date = (value: Date | string | null | undefined): string | null =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

/** A date as the documents print it — `5 May 2026`. */
export const printDate = date;

/**
 * Prints the documents that have no page of their own — a receipt, a payment
 * — and emails them. One layout for all of them, headed by the business's own company.
 *
 * The invoice is not printed here: it has its own renderer and settings.
 */
@Injectable()
export class DocumentPrintService {
  private readonly logger = new Logger(DocumentPrintService.name);

  constructor(
    private readonly companies: CompaniesService,
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly businessBranding: BusinessEmailBrandingService,
  ) {}

  /** The document as a page of HTML, to print or save as a PDF. */
  async render(doc: TPrintInput): Promise<string> {
    return renderDocument({ ...doc, from: await this.issuer() });
  }

  /**
   * Sends the document to its other party, the printed page attached. A send
   * that cannot go out is an error — whoever asked must not be told it went.
   */
  async send(
    doc: TPrintInput,
    recipient: { email?: string | null; name?: string | null },
  ): Promise<void> {
    if (!recipient.email) {
      throw new BadRequestException(
        `${doc.to.name || 'The recipient'} has no email address on file`,
      );
    }
    const issuer = await this.issuer();
    const heading = `${doc.kind} ${doc.number}`;
    const intro = `Please find ${doc.kind.toLowerCase()} ${doc.number}${
      issuer ? ` from ${issuer.name}` : ''
    } attached.`;
    const greeting = `Hi ${recipient.name?.trim() || 'there'}`;
    const branding = await this.businessBranding.forTenant(
      RequestContext.get('tenantId'),
    );

    const sent = await this.email.send({
      to: recipient.email,
      subject: issuer ? `${heading} · ${issuer.name}` : heading,
      html: this.templates.generateHTML({
        ...branding,
        title: heading,
        greeting: escapeHtml(greeting),
        content: `<p>${escapeHtml(intro)}</p>`,
      }),
      text: this.templates.generateText({
        ...branding,
        title: heading,
        greeting,
        content: intro,
      }),
      attachments: [
        {
          filename:
            `${doc.kind}-${doc.number}`.replace(/[^\w.-]+/g, '_') + '.html',
          content: renderDocument({ ...doc, from: issuer }),
          contentType: 'text/html; charset=utf-8',
        },
      ],
    });
    if (!sent) {
      throw new ServiceUnavailableException(
        'The email could not be sent. Check the mail settings and try again.',
      );
    }
    this.logger.log(`${heading} emailed`);
  }

  /** The business's own company — who the document is from. */
  private async issuer(): Promise<TPrintParty | null> {
    const businessId =
      RequestContext.get('businessId') ?? RequestContext.get('tenantId');
    if (!businessId) return null;
    const company = await this.companies
      .findForBusiness(String(businessId))
      .catch(() => null);
    return company ? partyOf(company) : null;
  }
}
