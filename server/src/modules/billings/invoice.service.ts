import { Injectable, NotFoundException } from "@nestjs/common";
import {
  EBillingStatus,
  type IBillingTotals,
  type TBillingInvoiceSettings,
} from "@payback-billing/contracts";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { FileUploadService } from "../../common/file-upload";
import { CompaniesService, PlatformCompanyService } from "../companies";
import { BillingsService } from "./billings.service";
import type { BillingEntity, BillingLineItemEntity } from "./entities";

const STATUS_COLOR: Record<EBillingStatus, string> = {
  [EBillingStatus.PENDING]: "#b45309",
  [EBillingStatus.PAID]: "#15803d",
  [EBillingStatus.PARTIALLY_PAID]: "#0e7490",
  [EBillingStatus.OVERDUE]: "#b91c1c",
  [EBillingStatus.CANCELLED]: "#6b7280",
  [EBillingStatus.REFUNDED]: "#7c3aed",
  [EBillingStatus.FAILED]: "#b91c1c",
};

type Party = {
  name: string;
  companyName: string | null;
  ntn: string | null;
  strn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
};

/**
 * Letterhead-style HTML invoice, laid out as the Payback invoice and
 * coloured with the Payback Billing brand — served as raw `text/html`
 * (print-to-PDF from the browser).
 */
@Injectable()
export class InvoiceService {
  constructor(
    private readonly billings: BillingsService,
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly platformCompany: PlatformCompanyService,
    private readonly files: FileUploadService,
  ) {}

  async render(billingId: string): Promise<string> {
    const details = await this.billings.getWithDetails(billingId);
    if (!details) throw new NotFoundException("Billing not found");

    const businessId = RequestContext.get("businessId");
    const business = businessId ? await this.businesses.findById(businessId) : null;

    // No tenant → the platform itself issued this billing (e.g. a business's
    // subscription invoice): the seller is the platform company from env.
    if (!details.tenantId) {
      const platform = this.platformCompany.get();
      if (platform) {
        return this.renderParties(details, {
          seller: {
            name: platform.companyName ?? "Company",
            companyName: platform.companyName,
            ntn: platform.ntn,
            strn: platform.strn,
            address: platform.companyAddress,
            phone: platform.companyPhoneNumber,
            email: platform.email,
          },
          logoUrl: platform.logoUrl,
          bankNotes: platform.bankNotes,
        });
      }
    }

    // Seller: the business's own company (no integration scope — a plain
    // invoice is not a submission).
    const sellerCompany = business
      ? await this.companies.findForBusiness(business.id)
      : null;

    return this.renderParties(details, {
      seller: {
        name: sellerCompany?.companyName ?? business?.name ?? "Company",
        companyName: sellerCompany?.companyName ?? null,
        ntn: sellerCompany?.ntn ?? null,
        strn: sellerCompany?.strn ?? null,
        address: sellerCompany?.companyAddress ?? null,
        phone: sellerCompany?.companyPhoneNumber ?? null,
        email: null,
      },
      logoUrl: await this.resolveLogoUrl(sellerCompany?.companyLogoId ?? null),
      bankNotes: sellerCompany?.bankNotes ?? null,
    });
  }

  /** Adds the buyer (the company the billing names) and builds the HTML. */
  private renderParties(
    details: NonNullable<
      Awaited<ReturnType<BillingsService["getWithDetails"]>>
    >,
    opts: { seller: Party; logoUrl: string | null; bankNotes: string | null },
  ): string {
    // Buyer: the company the invoice names, and its owning portal user for the
    // contact name and email.
    const buyerCompany = details.company ?? null;
    const recipient = details.company?.user;
    const buyer: Party = {
      name: `${recipient?.firstName ?? ""} ${recipient?.lastName ?? ""}`.trim(),
      companyName: buyerCompany?.companyName ?? null,
      ntn: buyerCompany?.ntn ?? null,
      strn: buyerCompany?.strn ?? null,
      address: buyerCompany?.companyAddress ?? null,
      phone: buyerCompany?.companyPhoneNumber ?? null,
      email: recipient?.email ?? null,
    };

    return this.buildHtml(details, details.lineItems, details.totals, {
      seller: opts.seller,
      buyer,
      logoUrl: opts.logoUrl,
      bankNotes: opts.bankNotes,
    });
  }

  /** Stored file id → its public URL (the same one `FileUploadService` stamps). */
  private async resolveLogoUrl(fileId: string | null): Promise<string | null> {
    if (!fileId) return null;
    try {
      const file = await this.files.get(fileId);
      return file.url || null;
    } catch {
      return null;
    }
  }

  private buildHtml(
    billing: BillingEntity,
    lineItems: BillingLineItemEntity[],
    totals: IBillingTotals,
    context: {
      seller: Party;
      buyer: Party;
      logoUrl: string | null;
      bankNotes: string | null;
    },
  ): string {
    const { seller, buyer, logoUrl, bankNotes } = context;
    const currency = billing.billingCurrency;
    const fmt = (value: number | string) => money(value, currency);
    const settings: TBillingInvoiceSettings = billing.invoiceSettings ?? {};
    // Space above the sheet, so a pre-printed letterhead can be cleared.
    // Payback's default is 72px; clamped to the schema's 0–200 either way.
    const topSpacing = Math.min(
      Math.max(Number(settings.topSpacing ?? 72) || 0, 0),
      200,
    );

    const paid = Number(billing.paidAmount) || 0;
    const remaining = Math.round((totals.grandTotal - paid) * 100) / 100;
    const statusColor = STATUS_COLOR[billing.status] ?? "#6b7280";
    const statusLabel = billing.status.replaceAll("_", " ");
    const hasTaxableItems = lineItems.some((item) => item.isTaxable);
    const invoiceTitle = hasTaxableItems ? "Sales Tax Invoice" : "Commercial Invoice";
    const invoiceNo = billing.invoiceRef || billing.id.slice(0, 8).toUpperCase();

    // ── Line items ──────────────────────────────────────────────────────────
    const lineItemsHtml = lineItems.length
      ? lineItems
          .map(
            (item, index) => `
          <tr class="${item.isTaxable ? "row-fbr" : index % 2 ? "row-alt" : ""}">
            <td class="c-num">${index + 1}</td>
            <td>
              <div class="item-desc">${esc(item.description) || "-"}</div>
              ${item.notes ? `<div class="item-notes">${esc(item.notes)}</div>` : ""}
            </td>
            <td class="c-center">${esc(String(Number(item.quantity) || 0))}</td>
            <td class="c-right">${fmt(item.unitPrice)}</td>
            <td class="c-right c-strong">${fmt((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}</td>
          </tr>`,
          )
          .join("")
      : '<tr><td colspan="5" class="c-empty">No line items</td></tr>';

    // ── Tax rows ────────────────────────────────────────────────────────────
    // Every rate is a percentage. Each `hide*` toggle removes the row only —
    // the amount is still in the total, which is why they are display-only.
    const taxRowsHtml = [
      // FED replaces sales tax when set, so only one of the two ever shows.
      totals.usesFed
        ? settings.hideFedPayable
          ? ""
          : `<div class="t-row"><span>FED Payable (${totals.mainTaxRate}%)</span><span>${fmt(totals.fedPayableAmount)}</span></div>`
        : hasTaxableItems
          ? `<div class="t-row"><span>Sales Tax (${totals.mainTaxRate}%)</span><span>${fmt(totals.salesTaxAmount)}</span></div>`
          : `<div class="t-row t-muted"><span>Sales Tax (${totals.mainTaxRate}%)</span><span>${fmt(0)}</span></div>`,
      totals.extraTaxRate && !settings.hideExtraTax
        ? `<div class="t-row"><span>Extra Tax (${totals.extraTaxRate}%)</span><span>${fmt(totals.extraTaxAmount)}</span></div>`
        : "",
      totals.furtherTaxRate && !settings.hideFurtherTax
        ? `<div class="t-row"><span>Further Tax (${totals.furtherTaxRate}%)</span><span>${fmt(totals.furtherTaxAmount)}</span></div>`
        : "",
      totals.withholdingRate && !settings.hideStWithheld
        ? `<div class="t-row"><span>ST Withheld at Source (${totals.withholdingRate}%)</span><span>-${fmt(totals.withholdingAmount)}</span></div>`
        : "",
      totals.discountRate && !settings.hideDiscount
        ? `<div class="t-row"><span>Discount (${totals.discountRate}%)</span><span>-${fmt(totals.discountAmount)}</span></div>`
        : "",
      totals.bedTaxRate
        ? `<div class="t-row"><span>Bed Tax (${totals.bedTaxRate}%)</span><span>${fmt(totals.bedTaxAmount)}</span></div>`
        : "",
    ].join("");

    // ── Invoice meta rows (right-hand panel) ────────────────────────────────
    const metaRows: [string, string][] = [
      ["Invoice No", invoiceNo],
      ["Issue Date", dateStr(billing.issueDate)],
      ...(settings.hideDueDate ? [] : [["Due Date", dateStr(billing.dueDate)] as [string, string]]),
    ];
    const metaHtml = metaRows
      .map(([label, value]) => `<div class="meta-row"><span>${label}</span><strong>${esc(value)}</strong></div>`)
      .join("");

    // ── Additional information (full width, 4 columns) ─────────────────────
    // An entry without a value adds nothing to the invoice, so drop it; when
    // nothing is left the whole section is omitted.
    const additionalInformation = (billing.additionalInformation ?? [])
      .map((entry) => ({
        label: String(entry?.label ?? "").trim(),
        value: String(entry?.value ?? "").trim(),
      }))
      .filter((entry) => entry.value);
    const additionalInfoHtml =
      additionalInformation.length && !settings.hideAdditionalInformation
        ? `<div class="extra-info"><div class="label">Additional Information</div><div class="extra-grid">${additionalInformation
            .map(({ label, value }) => `<div class="extra-item"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`)
            .join("")}</div></div>`
        : "";

    // ── FBR details strip (independent of the line items table) ─────────────
    // `hideFbrDetails` hides the whole strip; the five per-entry toggles hide
    // one column without losing the rest.
    const itemSpecs = [
      ["HS Code", settings.hideHsCode ? null : billing.hsCode],
      ["UoM", settings.hideUoM ? null : billing.uoM],
      ["Sale Type", settings.hideSaleType ? null : billing.saleType],
      ["SRO", settings.hideSroNo ? null : billing.sroNo],
      ["Item S. No.", settings.hideItemNo ? null : billing.itemNo],
    ].filter(([, value]) => Boolean(value)) as [string, string][];
    const itemSpecsHtml =
      itemSpecs.length && !settings.hideFbrDetails
        ? `<div class="items"><div class="item-specs">${itemSpecs
            .map(([label, value]) => `<div class="spec"><span>${label}</span><strong>${esc(value)}</strong></div>`)
            .join("")}</div></div>`
        : "";

    const partyLine = (label: string | null, value: string | null) =>
      value ? `<div class="party-line">${label ? `${label}: ` : ""}${esc(value)}</div>` : "";

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${invoiceTitle} #${esc(invoiceNo)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Geist:wght@100..900&display=swap"
  />
  <style>
    /* Payback Billing brand: royal blue #1800a0 + logo orange #fca014 */
    :root {
      --ink: #1c1936;
      --accent: #1800a0;
      --accent-2: #fca014;
      --rule: #8b88a6;
      --rule-soft: #c8c5dc;
      --text: #1c1936;
      --muted: #1c1936;
      --band: #f6f5fb;
      --band-accent: #fff4e2;
      --band-blue: #edebf9;
      --font: Inter, Geist, 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: var(--font);
      background: #fff;
      color: var(--text);
      font-size: 14.5px;
      line-height: 1.5;
      padding: ${topSpacing}px 16px 24px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .invoice {
      max-width: 860px;
      margin: 0 auto;
      background: #fff;
      border: 1px solid var(--rule);
      position: relative;
    }
    /* Letterhead */
    .letterhead {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 24px;
      padding: 22px 28px 18px;
      background: var(--band-blue);
      color: var(--ink);
      border-bottom: 2px solid var(--accent);
    }
    .company { display: flex; gap: 14px; align-items: flex-start; min-width: 0; }
    .company-logo { width: 58px; height: 58px; flex-shrink: 0; object-fit: contain; }
    .company-name { font-size: 20px; font-weight: 700; color: var(--ink); letter-spacing: -0.01em; }
    .company-line { font-size: 13px; color: var(--ink); margin-top: 1px; }
    .company-line b { color: var(--ink); font-weight: 700; }
    .doc-title { text-align: right; flex-shrink: 0; }
    .doc-title h1 {
      font-size: 21px; font-weight: 700; color: var(--accent); text-transform: uppercase;
      letter-spacing: 0.12em; line-height: 1.2;
    }
    .doc-ref { font-size: 14px; color: var(--ink); margin-top: 6px; }
    .doc-ref strong { color: var(--ink); font-weight: 700; }
    .status {
      display: inline-block; margin-top: 8px; padding: 2px 10px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
    }

    /* Parties + meta */
    .parties { display: flex; gap: 0; flex-wrap: wrap; border-bottom: 1px solid var(--rule); }
    .card { flex: 1 1 280px; padding: 16px 28px; min-width: 0; }
    .bill-to { background: var(--band-accent); }
    .meta { background: var(--band-blue); border-left: 1px solid var(--rule); flex: 0 1 320px; }
    .label {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;
      color: var(--ink); margin-bottom: 8px;
    }
    .party-name { font-size: 16px; font-weight: 700; color: var(--ink); }
    .party-line { font-size: 13.5px; color: var(--muted); margin-top: 1px; }
    .party-company { font-size: 14.5px; font-weight: 600; color: var(--ink); margin-top: 6px; }
    .meta-row {
      display: flex; justify-content: space-between; gap: 16px; padding: 4px 0;
      border-bottom: 1px solid var(--rule-soft); font-size: 13.5px;
    }
    .meta-row:last-child { border-bottom: 0; }
    .meta-row span { color: var(--muted); }
    .meta-row strong { color: var(--ink); font-weight: 600; text-align: right; word-break: break-word; }
    .meta-row.paid strong { color: #15803d; }

    /* Additional information (full width, 4 columns) */
    .extra-info { padding: 16px 28px; border-bottom: 1px solid var(--rule); }
    .extra-grid {
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 24px;
    }
    .extra-item {
      min-width: 0; padding: 7px 0;
      border-bottom: 1px solid var(--rule-soft);
    }
    .extra-item span {
      display: block; font-size: 13.5px; font-weight: 700; color: var(--ink);
    }
    .extra-item strong {
      display: block; font-size: 13.5px; font-weight: 400; color: var(--ink);
      word-break: break-word;
    }

    /* Subject */
    .subject { padding: 14px 28px 0; }
    .subject-title { font-size: 15px; font-weight: 700; color: var(--ink); }
    .subject-desc { font-size: 13.5px; color: var(--muted); margin-top: 1px; }

    /* Items table */
    .items { padding: 14px 28px 0; }
    .item-specs {
      display: flex; flex-wrap: wrap; gap: 4px 24px;
      padding: 8px 12px; margin-bottom: 8px;
      border: 1px solid var(--rule); background: var(--band-blue);
    }
    .item-specs .spec { font-size: 13px; display: flex; gap: 6px; align-items: baseline; }
    .item-specs .spec span { color: var(--ink); font-weight: 700; font-size: 13px; }
    .item-specs .spec strong { color: var(--ink); font-weight: 400; font-size: 13px; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--rule); }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    thead th {
      background: var(--band-accent); color: var(--ink);
      font-size: 11px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.08em; padding: 9px 12px;
      text-align: left; white-space: nowrap; border-right: 1px solid var(--rule);
      border-bottom: 2px solid var(--accent-2);
    }
    thead th:last-child { border-right: 0; }
    tbody td {
      padding: 9px 12px; border-top: 1px solid var(--rule-soft);
      border-right: 1px solid var(--rule-soft); vertical-align: top; color: var(--text);
    }
    tbody td:last-child { border-right: 0; }
    .row-alt td { background: #fffaf1; }
    .row-fbr td { background: #fff; }
    .c-num { width: 36px; color: var(--muted); }
    .c-center { text-align: center; white-space: nowrap; width: 80px; }
    .c-right { text-align: right; white-space: nowrap; width: 140px; }
    thead th.c-center { text-align: center; }
    thead th.c-right { text-align: right; }
    .c-strong { font-weight: 700; color: var(--ink); }
    .c-empty { text-align: center; color: var(--muted); padding: 20px; }
    .item-desc { color: var(--ink); font-weight: 600; }
    .item-notes { font-size: 12.5px; color: var(--muted); margin-top: 2px; }

    /* Totals */
    .summary { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding: 18px 28px; flex-wrap: wrap; }
    .bank { flex: 1 1 260px; max-width: 400px; }
    .bank-box { border: 1px solid var(--rule); padding: 12px 14px; background: var(--band-blue); }
    .bank-text { font-size: 13.5px; line-height: 1.55; color: var(--text); white-space: pre-line; }
    .totals { flex: 0 1 330px; margin-left: auto; border: 1px solid var(--rule); }
    .t-row { display: flex; justify-content: space-between; gap: 16px; padding: 7px 14px; font-size: 14px; border-bottom: 1px solid var(--rule-soft); }
    .t-row span:first-child { color: var(--muted); }
    .t-row span:last-child { color: var(--ink); font-weight: 600; white-space: nowrap; }
    .t-muted span { color: var(--muted) !important; }
    .t-paid span:last-child { color: #15803d; }
    .t-remaining span:last-child { color: #b45309; }
    .t-total {
      background: var(--band-accent); border-bottom: 0; padding: 11px 14px;
      border-top: 2px solid var(--accent-2);
    }
    .t-total span:first-child {
      color: var(--ink); font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em;
      font-size: 12px; align-self: center;
    }
    .t-total span:last-child { color: var(--accent); font-size: 18px; font-weight: 700; }

    /* Closing */
    .auto-note {
      margin: 0 28px 18px; padding: 8px 0;
      border-top: 1px solid var(--rule);
      font-size: 12.5px; color: var(--muted); text-align: center;
    }

    @media (max-width: 640px) {
      .letterhead { flex-direction: column; }
      .doc-title { text-align: left; }
      .meta { border-left: 0; border-top: 1px solid var(--rule); }
      .letterhead, .parties .card, .subject, .items, .summary,
      .extra-info { padding-left: 16px; padding-right: 16px; }
      .auto-note { margin-left: 16px; margin-right: 16px; }
      .extra-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    /* Zero page margin leaves the browser no room to print its own header/footer
       (date, page title, URL, page numbers); spacing comes from body padding. */
    @page { size: A4; margin: 0; }
    @media print {
      body { background: #fff; padding: 12mm; }
      .invoice { border: 1px solid var(--rule); max-width: 100%; }
      tr, .totals, .bank-box, .extra-info { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="invoice">
    <!-- Letterhead -->
    <div class="letterhead">
      <div class="company">
        ${logoUrl ? `<img class="company-logo" src="${esc(logoUrl)}" alt="${esc(seller.name)}" crossorigin="anonymous" onerror="this.style.display='none'" />` : ""}
        <div>
          <div class="company-name">${esc(seller.name)}</div>
          ${seller.address && !settings.hideSellerAddress ? `<div class="company-line">${esc(seller.address)}</div>` : ""}
          ${seller.phone && !settings.hideSellerPhone ? `<div class="company-line"><b>Ph:</b> ${esc(seller.phone)}</div>` : ""}
          ${seller.ntn && !settings.hideSellerNtn ? `<div class="company-line"><b>NTN:</b> ${esc(seller.ntn)}</div>` : ""}
          ${seller.strn && !settings.hideSellerStrn ? `<div class="company-line"><b>STRN:</b> ${esc(seller.strn)}</div>` : ""}
        </div>
      </div>
      <div class="doc-title">
        <h1>${invoiceTitle}</h1>
        <div class="doc-ref">No. <strong>#${esc(invoiceNo)}</strong></div>
        <span class="status" style="background:${statusColor}1a;color:${statusColor};border:1px solid ${statusColor}40;">${esc(statusLabel)}</span>
      </div>
    </div>

    <!-- Bill To + Invoice details -->
    <div class="parties">
      <div class="card bill-to">
        <div class="label">Bill To</div>
        <div class="party-name">${esc(buyer.name) || "-"}</div>
        ${settings.hideClientEmail ? "" : partyLine(null, buyer.email)}
        ${buyer.companyName ? `<div class="party-company">${esc(buyer.companyName)}</div>` : ""}
        ${settings.hideClientAddress ? "" : partyLine(null, buyer.address)}
        ${settings.hideClientPhone ? "" : partyLine("Ph", buyer.phone)}
        ${settings.hideClientNtn ? "" : partyLine("NTN", buyer.ntn)}
        ${settings.hideClientStrn ? "" : partyLine("STRN", buyer.strn)}
      </div>
      <div class="card meta">
        <div class="label">Invoice Details</div>
        ${metaHtml}
        ${billing.attemptedAt ? `<div class="meta-row paid"><span>Status Updated At</span><strong>${dateStr(billing.attemptedAt)}</strong></div>` : ""}
      </div>
    </div>

    <!-- Additional Information -->
    ${additionalInfoHtml}

    <!-- Title / Description -->
    ${billing.title ? `
    <div class="subject">
      <div class="subject-title">${esc(billing.title)}</div>
      ${billing.description ? `<div class="subject-desc">${esc(billing.description)}</div>` : ""}
    </div>` : ""}

    <!-- FBR details -->
    ${itemSpecsHtml}

    <!-- Line Items -->
    <div class="items"${settings.hideLineItems ? ' style="display:none"' : ""}>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="c-num">#</th>
              <th>Description</th>
              <th class="c-center">Qty</th>
              <th class="c-right">Unit Price</th>
              <th class="c-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${lineItemsHtml}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Bank details + Totals -->
    <div class="summary">
      <div class="bank">
        ${bankNotes && !settings.hideBankDetails ? `
        <div class="label">Banking Account Details</div>
        <div class="bank-box"><div class="bank-text">${esc(bankNotes.trim())}</div></div>` : ""}
      </div>

      <div class="totals">
        <div class="t-row"><span>Subtotal</span><span>${fmt(totals.subtotal)}</span></div>
        ${taxRowsHtml}
        <!-- Sub Total is the taxable items plus their taxes: the figure the tax
             authority is told about. Non-taxable lines join at the Grand Total. -->
        <div class="t-row t-subtotal"><span>Sub Total</span><span>${fmt(totals.subTotal)}</span></div>
        ${totals.nonTaxableSubtotal > 0 ? `<div class="t-row"><span>Non-taxable Items</span><span>${fmt(totals.nonTaxableSubtotal)}</span></div>` : ""}
        ${paid > 0 ? `<div class="t-row t-paid"><span>Paid Amount</span><span>${fmt(paid)}</span></div>` : ""}
        ${remaining > 0 && paid > 0 ? `<div class="t-row t-remaining"><span>Remaining</span><span>${fmt(remaining)}</span></div>` : ""}
        <div class="t-row t-total"><span>Grand Total</span><span>${fmt(totals.grandTotal)}</span></div>
      </div>
    </div>

    <!-- Auto-generated note -->
    ${settings.hideAutoNote ? "" : '<div class="auto-note">This is a system-generated invoice and does not require a signature.</div>'}
  </div>
</body>
</html>`;
  }
}

function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function money(value: number | string, currency: string): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function dateStr(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
