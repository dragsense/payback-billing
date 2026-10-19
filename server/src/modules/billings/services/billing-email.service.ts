import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { formatQuantity, lineAmount, type IBillingTotals } from '@payback-billing/contracts';
import {
  BusinessEmailBrandingService,
  EmailService,
  EmailTemplateService,
  type SendEmailOptions,
} from '../../../common/email';
import type { BillingEntity, BillingLineItemEntity } from '../entities';

/** `maxDecimals` above 2 shows a unit price in full (stored to 8). */
function money(value: string | number, currency: string, maxDecimals = 2): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: maxDecimals })} ${currency}`;
}

/** A billing with its line items and computed totals (`getWithDetails`). */
type BillingWithDetails = BillingEntity & {
  lineItems?: BillingLineItemEntity[];
  totals?: IBillingTotals;
};

@Injectable()
export class BillingEmailService {
  private readonly logger = new Logger(BillingEmailService.name);

  constructor(
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly businessBranding: BusinessEmailBrandingService,
  ) {}

  /** Sent automatically once a billing is marked fully paid. */
  async sendPaid(billing: BillingEntity): Promise<void> {
    await this.send(billing, {
      subjectSuffix: 'payment received',
      title: `Payment received — ${billing.title}`,
      intro: `We've received your payment for <strong>${escapeHtml(billing.title)}</strong>.`,
    });
  }

  /**
   * Admin-triggered send to the billed company's owner, regardless of billing
   * status. Unlike the automatic emails, a send that can't go out is an
   * error — the admin asked for it and must not be told it was sent.
   */
  async sendManual(
    billing: BillingWithDetails,
    /** The rendered invoice page, attached as an `.html` file. */
    invoiceHtml?: string,
  ): Promise<void> {
    if (!billing.company?.user?.email) {
      throw new BadRequestException(
        "The billed company's owner has no email address",
      );
    }
    const sent = await this.send(billing, {
      subjectSuffix: 'invoice',
      title: billing.title,
      intro: invoiceHtml
        ? `Here's your invoice for <strong>${escapeHtml(billing.title)}</strong>. The full invoice is attached.`
        : `Here's your invoice for <strong>${escapeHtml(billing.title)}</strong>.`,
      attachments: invoiceHtml
        ? [
            {
              filename: `Invoice-${(billing.invoiceRef ?? billing.id.slice(0, 8)).replace(/[^\w.-]+/g, '_')}.html`,
              content: invoiceHtml,
              contentType: 'text/html; charset=utf-8',
            },
          ]
        : undefined,
    });
    if (!sent) {
      throw new ServiceUnavailableException(
        'The invoice email could not be sent. Check the mail settings and try again.',
      );
    }
  }

  private async send(
    billing: BillingWithDetails,
    opts: {
      subjectSuffix: string;
      title: string;
      intro: string;
      attachments?: SendEmailOptions['attachments'];
    },
  ): Promise<boolean> {
    // The owner of the billed company — only empty when `company.user`
    // wasn't loaded with the billing.
    const recipient = billing.company?.user;
    if (!recipient?.email) {
      this.logger.warn(`Billing ${billing.id}: no recipient email — skip send`);
      return false;
    }

    const name = recipient.firstName || 'there';
    const currency = billing.billingCurrency;
    const amount = money(billing.amount, currency);
    const due = new Date(billing.dueDate).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const invoiceNo = billing.invoiceRef ?? null;
    const emailBranding = await this.businessBranding.forTenant(
      billing.tenantId,
    );

    const html = this.templates.generateHTML({
      ...emailBranding,
      title: opts.title,
      greeting: `Hi ${escapeHtml(name)}`,
      content: `
        <p>${opts.intro}</p>
        <p>
          ${invoiceNo ? `Invoice number: <strong>${escapeHtml(invoiceNo)}</strong><br/>` : ''}
          Amount: <strong>${escapeHtml(amount)}</strong><br/>
          Due date: ${escapeHtml(due)}
        </p>
        ${this.lineItemsHtml(billing, currency)}
      `,
    });
    const text = this.templates.generateText({
      ...emailBranding,
      title: opts.title,
      greeting: `Hi ${name}`,
      content: [
        invoiceNo ? `Invoice number: ${invoiceNo}` : null,
        `Amount: ${amount}`,
        `Due date: ${due}`,
        ...(billing.lineItems ?? []).map(
          (item) =>
            `- ${item.description}: ${formatQuantity(item.quantity)} x ${money(item.unitPrice, currency, 8)}`,
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    });

    const ok = await this.email.send({
      to: recipient.email,
      subject: invoiceNo
        ? `${billing.title} (${invoiceNo}) · ${opts.subjectSuffix}`
        : `${billing.title} · ${opts.subjectSuffix}`,
      html,
      text,
      attachments: opts.attachments,
    });
    if (ok) {
      this.logger.log(
        `Billing email sent to ${recipient.email} (${billing.id})`,
      );
    }
    return ok;
  }

  /** Line items and the totals summary, when the billing was loaded with them. */
  private lineItemsHtml(billing: BillingWithDetails, currency: string): string {
    const items = billing.lineItems ?? [];
    if (!items.length) return '';
    const cell = 'padding:6px 8px;border-bottom:1px solid #eee;';
    const rows = items
      .map(
        (item) => `
          <tr>
            <td style="${cell}">${escapeHtml(item.description)}</td>
            <td style="${cell}text-align:right">${formatQuantity(item.quantity)}</td>
            <td style="${cell}text-align:right">${escapeHtml(money(item.unitPrice, currency, 8))}</td>
            <td style="${cell}text-align:right">${escapeHtml(money(lineAmount(item.quantity, item.unitPrice), currency))}</td>
          </tr>`,
      )
      .join('');
    const totals = billing.totals;
    const totalRow = (label: string, value: number, bold = false) => `
      <tr>
        <td colspan="3" style="padding:4px 8px;text-align:right;${bold ? 'font-weight:bold;' : ''}">${label}</td>
        <td style="padding:4px 8px;text-align:right;${bold ? 'font-weight:bold;' : ''}">${escapeHtml(money(value, currency))}</td>
      </tr>`;
    const summary = totals
      ? [
          totalRow('Subtotal', totals.subtotal),
          totals.mainTaxAmount > 0
            ? totalRow(
                totals.usesFed ? 'FED payable' : 'Sales tax',
                totals.mainTaxAmount,
              )
            : '',
          totals.extraTaxAmount > 0
            ? totalRow('Extra tax', totals.extraTaxAmount)
            : '',
          totals.furtherTaxAmount > 0
            ? totalRow('Further tax', totals.furtherTaxAmount)
            : '',
          totals.withholdingAmount > 0
            ? totalRow('ST withheld at source', -totals.withholdingAmount)
            : '',
          totals.bedTaxAmount > 0
            ? totalRow('Bed tax', totals.bedTaxAmount)
            : '',
          totals.discountAmount > 0
            ? totalRow('Discount', -totals.discountAmount)
            : '',
          totalRow('Grand total', totals.grandTotal, true),
        ].join('')
      : '';
    return `
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">
        <thead>
          <tr style="background:#f5f5f5">
            <th style="padding:6px 8px;text-align:left">Description</th>
            <th style="padding:6px 8px;text-align:right">Qty</th>
            <th style="padding:6px 8px;text-align:right">Unit price</th>
            <th style="padding:6px 8px;text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}${summary}</tbody>
      </table>`;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
