import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  formatQuantity,
  lineAmount,
  type IBillingTotals,
  type TSendBillingEmailData,
} from '@payback-billing/contracts';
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
    input: TSendBillingEmailData,
    /** The rendered invoice page, attached as an `.html` file. */
    invoiceHtml?: string,
  ): Promise<string> {
    const to = input.to ?? billing.company?.user?.email;
    if (!to) {
      throw new BadRequestException(
        "The billed company's owner has no email address — enter one to send to",
      );
    }
    const sent = await this.send(billing, {
      to,
      message: input.message ?? null,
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
    return to;
  }

  private async send(
    billing: BillingWithDetails,
    opts: {
      /** Defaults to the billed company's owner. */
      to?: string;
      /** The sender's own note, shown above the invoice summary. */
      message?: string | null;
      subjectSuffix: string;
      title: string;
      intro: string;
      attachments?: SendEmailOptions['attachments'];
    },
  ): Promise<boolean> {
    // The owner of the billed company — only empty when `company.user`
    // wasn't loaded with the billing.
    const recipient = billing.company?.user;
    const to = opts.to ?? recipient?.email;
    if (!to) {
      this.logger.warn(`Billing ${billing.id}: no recipient email — skip send`);
      return false;
    }

    // Greeted by name only when it goes to the owner themselves.
    const name =
      (to === recipient?.email && recipient?.firstName) || 'there';
    const message = opts.message?.trim() || null;
    const currency = billing.billingCurrency;
    // The worked-out total, as on the invoice; the stored amount only when the
    // billing was loaded without its totals.
    const amount = money(billing.totals?.grandTotal ?? billing.amount, currency);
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
        ${message ? `<p>${escapeHtml(message).replace(/\r?\n/g, '<br/>')}</p>` : ''}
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
        message,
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
      to,
      subject: invoiceNo
        ? `${billing.title} (${invoiceNo}) · ${opts.subjectSuffix}`
        : `${billing.title} · ${opts.subjectSuffix}`,
      html,
      text,
      attachments: opts.attachments,
    });
    if (ok) {
      this.logger.log(
        `Billing email sent to ${to} (${billing.id})`,
      );
    }
    return ok;
  }

  /**
   * The totals in the invoice's order (`InvoiceService`), so the email adds up
   * the same way: taxable items → their taxes → taxable total → non-taxable
   * items → bed tax → total → discount → grand total. With no taxable item
   * there are no taxes. The invoice's hide toggles drop the same rows.
   */
  private totalsRows(
    billing: BillingWithDetails,
    totals: IBillingTotals,
    row: (label: string, value: number, bold?: boolean) => string,
  ): string {
    const settings = billing.invoiceSettings ?? {};
    const hasTaxableItems = (billing.lineItems ?? []).some((item) => item.isTaxable);
    const hasNonTaxable = hasTaxableItems && totals.nonTaxableSubtotal > 0;

    const taxRows = [
      totals.usesFed
        ? settings.hideFedPayable
          ? ''
          : row(`FED payable (${totals.mainTaxRate}%)`, totals.fedPayableAmount)
        : row(`Sales tax (${totals.mainTaxRate}%)`, totals.salesTaxAmount),
      totals.extraTaxRate && !settings.hideExtraTax
        ? row(`Extra tax (${totals.extraTaxRate}%)`, totals.extraTaxAmount)
        : '',
      totals.furtherTaxRate && !settings.hideFurtherTax
        ? row(`Further tax (${totals.furtherTaxRate}%)`, totals.furtherTaxAmount)
        : '',
      totals.withholdingRate && !settings.hideStWithheld
        ? row(`ST withheld at source (${totals.withholdingRate}%)`, -totals.withholdingAmount)
        : '',
    ].join('');
    const bedTax = totals.bedTaxRate
      ? row(`Bed tax (${totals.bedTaxRate}%)`, totals.bedTaxAmount)
      : '';
    const discount =
      totals.discountRate && !settings.hideDiscount
        ? row(`Discount (${totals.discountRate}%)`, -totals.discountAmount)
        : '';
    // Worth its own line only when it sums two groups or a discount follows.
    const totalBand = hasNonTaxable || discount ? row('Total', totals.combinedTotal, true) : '';

    const body = !hasTaxableItems
      ? [row('Subtotal', totals.subtotal), bedTax, totalBand, discount]
      : [
          row(hasNonTaxable ? 'Subtotal (taxable items)' : 'Subtotal', totals.taxableSubtotal),
          taxRows,
          hasNonTaxable
            ? row('Taxable total', totals.total, true) +
              row('Subtotal (non-taxable items)', totals.nonTaxableSubtotal)
            : '',
          bedTax,
          totalBand,
          discount,
        ];
    return [...body, row('Grand total', totals.grandTotal, true)].join('');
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
    const summary = totals ? this.totalsRows(billing, totals, totalRow) : '';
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
