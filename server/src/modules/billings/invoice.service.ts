import { Injectable, NotFoundException } from "@nestjs/common";
import {
  EBillingStatus,
  ETaxAuthority,
  type IBillingTotals,
} from "@payback-billing/contracts";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { FileUploadService } from "../../common/file-upload";
import { CompanyInformationService } from "../company-information";
import { BillingsService } from "./billings.service";
import type { BillingEntity, BillingLineItemEntity } from "./entities";

const AUTHORITY_COLOR: Record<ETaxAuthority, string> = {
  [ETaxAuthority.FBR]: "#1d4ed8",
  [ETaxAuthority.PRA]: "#15803d",
  [ETaxAuthority.NONE]: "#6b7280",
};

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
  address: string | null;
  phone: string | null;
  province: string | null;
  country: string | null;
  email: string | null;
};

/**
 * Full-color, letterhead-style HTML invoice — served as raw `text/html`
 * (print-to-PDF from the browser). No PDF-generation dependency added.
 */
@Injectable()
export class InvoiceService {
  constructor(
    private readonly billings: BillingsService,
    private readonly businesses: BaseBusinessService,
    private readonly companyInformation: CompanyInformationService,
    private readonly files: FileUploadService,
  ) {}

  async render(billingId: string): Promise<string> {
    const details = await this.billings.getWithDetails(billingId);
    if (!details) throw new NotFoundException("Billing not found");

    const businessId = RequestContext.get("businessId");
    const business = businessId ? await this.businesses.findById(businessId) : null;
    const sellerCompany = business?.userId
      ? await this.companyInformation.findByUserId(business.userId)
      : null;
    const buyerCompany = details.recipientUserId
      ? await this.companyInformation.findByUserId(details.recipientUserId)
      : null;

    const recipient = details.recipientUser;
    const seller: Party = {
      name: business?.name ?? sellerCompany?.companyName ?? "—",
      companyName: sellerCompany?.companyName ?? null,
      ntn: sellerCompany?.ntn ?? null,
      address: sellerCompany?.companyAddress ?? null,
      phone: sellerCompany?.companyPhoneNumber ?? null,
      province: sellerCompany?.companyProvince ?? null,
      country: sellerCompany?.companyCountry ?? null,
      email: null,
    };
    const buyer: Party = {
      name:
        `${recipient?.firstName ?? ""} ${recipient?.lastName ?? ""}`.trim() ||
        "—",
      companyName: buyerCompany?.companyName ?? null,
      ntn: buyerCompany?.ntn ?? null,
      address: buyerCompany?.companyAddress ?? null,
      phone: buyerCompany?.companyPhoneNumber ?? null,
      province: buyerCompany?.companyProvince ?? null,
      country: buyerCompany?.companyCountry ?? null,
      email: recipient?.email ?? null,
    };

    return this.buildHtml(details, details.lineItems, details.totals, {
      seller,
      buyer,
      logoUrl: await this.resolveLogoUrl(sellerCompany?.companyLogoId ?? null),
      bankNotes: sellerCompany?.bankNotes ?? null,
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
    const paid = Number(billing.paidAmount) || 0;
    const remaining = Math.round((totals.payable - paid) * 100) / 100;
    const statusColor = STATUS_COLOR[billing.status] ?? "#6b7280";

    const lineRows = lineItems
      .map(
        (item) => `
        <tr>
          <td>${esc(item.description)}</td>
          <td class="num">${esc(String(item.quantity))}</td>
          <td class="num">${money(item.unitPrice, currency)}</td>
          <td class="num">${money(
            Number(item.quantity) * Number(item.unitPrice),
            currency,
          )}</td>
          <td>
            <span class="badge" style="background:${AUTHORITY_COLOR[item.taxAuthority]}1a;color:${AUTHORITY_COLOR[item.taxAuthority]};border-color:${AUTHORITY_COLOR[item.taxAuthority]}55">
              ${esc(item.taxAuthority)}
            </span>
          </td>
        </tr>`,
      )
      .join("");

    const partyLines = (party: Party) =>
      [
        party.companyName ? `<p class="strong">${esc(party.companyName)}</p>` : "",
        party.address ? `<p class="muted">${esc(party.address)}</p>` : "",
        [party.province, party.country].filter(Boolean).length
          ? `<p class="muted">${[party.province, party.country]
              .filter(Boolean)
              .map(esc)
              .join(", ")}</p>`
          : "",
        party.phone ? `<p class="muted">Ph: ${esc(party.phone)}</p>` : "",
        party.email ? `<p class="muted">${esc(party.email)}</p>` : "",
        party.ntn ? `<p class="tag">NTN ${esc(party.ntn)}</p>` : "",
      ].join("");

    // Only the classification fields that carry a value get a row.
    const classification = [
      ["HS code", billing.hsCode],
      ["Sale type", billing.saleType],
      ["UoM", billing.uoM],
      ["SRO no.", billing.sroNo],
      ["Item no.", billing.itemNo],
      ["External ref.", billing.externalRef],
    ].filter(([, value]) => Boolean(value)) as [string, string][];

    return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Invoice ${esc(billing.invoiceRef ?? billing.id.slice(0, 8))}</title>
<style>
  :root {
    --brand: #4f46e5;
    --brand-2: #7c3aed;
    --brand-light: #eef2ff;
    --accent: #0e7490;
    --ink: #111827;
    --muted: #6b7280;
    --border: #e5e7eb;
  }
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", system-ui, sans-serif;
    color: var(--ink);
    margin: 0;
    padding: 32px;
    background: #f3f4f6;
  }
  .sheet {
    max-width: 860px;
    margin: 0 auto;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.08);
    overflow: hidden;
    border: 1px solid var(--border);
  }
  .letterhead {
    background: linear-gradient(135deg, var(--brand), var(--brand-2));
    color: #fff;
    padding: 26px 36px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
  }
  .letterhead .identity { display: flex; gap: 14px; align-items: flex-start; }
  .letterhead .logo {
    width: 56px; height: 56px; border-radius: 10px;
    object-fit: contain; background: rgba(255,255,255,0.92); padding: 4px;
    flex: none;
  }
  .letterhead h1 { margin: 0; font-size: 24px; letter-spacing: 0.4px; }
  .letterhead .biz { font-size: 13px; opacity: 0.92; margin-top: 5px; line-height: 1.5; }
  .letterhead .invoice-meta { text-align: right; font-size: 13px; }
  .letterhead .invoice-meta .kind { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.85; }
  .letterhead .invoice-meta .ref { font-size: 20px; font-weight: 700; margin-top: 2px; }
  .status {
    display: inline-block;
    margin-top: 8px;
    padding: 4px 12px;
    border-radius: 999px;
    background: #fff;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }
  .body { padding: 26px 36px 8px; }
  .boxes { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
  .boxes.triple { grid-template-columns: 1fr 1fr 1fr; }
  .box {
    border: 1px solid var(--border);
    border-top: 3px solid var(--brand);
    border-radius: 10px;
    padding: 14px 16px;
    background: #fafafa;
  }
  .box.accent { border-top-color: var(--accent); }
  .box h3 {
    margin: 0 0 8px;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--brand);
  }
  .box.accent h3 { color: var(--accent); }
  .box p { margin: 2px 0; font-size: 13px; }
  .box p.strong { font-weight: 600; }
  .box p.muted { color: var(--muted); }
  .box p.tag {
    display: inline-block;
    margin-top: 6px;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--brand-light);
    color: var(--brand);
    font-size: 11px;
    font-weight: 600;
  }
  .kv { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; padding: 3px 0; }
  .kv span:first-child { color: var(--muted); }
  .section-title {
    margin: 22px 0 6px;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--brand);
  }
  .subject { padding: 12px 16px; border-radius: 10px; background: var(--brand-light); margin-bottom: 8px; }
  .subject h2 { margin: 0; font-size: 16px; }
  .subject p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  thead th {
    text-align: left;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #fff;
    background: var(--brand);
    padding: 10px 12px;
  }
  thead th.num, td.num { text-align: right; }
  tbody td {
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
  }
  tbody tr:nth-child(even) { background: #fbfbfd; }
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    border: 1px solid;
  }
  .summary { display: grid; grid-template-columns: 1fr 340px; gap: 20px; margin-top: 20px; align-items: start; }
  .totals-box {
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .totals-box .row {
    display: flex;
    justify-content: space-between;
    padding: 8px 16px;
    font-size: 13px;
    border-bottom: 1px solid var(--border);
  }
  .totals-box .row.total {
    background: var(--brand-light);
    font-weight: 700;
    font-size: 15px;
    color: var(--brand);
  }
  .totals-box .row.paid { color: #15803d; font-weight: 600; }
  .totals-box .row.remaining { color: #c2410c; font-weight: 600; }
  .totals-box .row.payable {
    background: var(--brand);
    color: #fff;
    font-weight: 700;
    font-size: 15px;
    border-bottom: none;
  }
  .bank {
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent);
    border-radius: 10px;
    padding: 14px 16px;
    background: #f0fdfa;
  }
  .bank h3 {
    margin: 0 0 6px;
    font-size: 12px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .bank pre {
    margin: 0;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-line;
    color: #334155;
  }
  .notes { margin-top: 16px; }
  .footer {
    margin-top: 20px;
    padding: 16px 36px 26px;
    font-size: 11px;
    color: var(--muted);
    border-top: 1px dashed var(--border);
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  @media print {
    body { background: #fff; padding: 0; }
    .sheet { box-shadow: none; border: none; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="letterhead">
      <div class="identity">
        ${logoUrl ? `<img class="logo" src="${esc(logoUrl)}" alt="${esc(seller.name)}" onerror="this.style.display='none'" />` : ""}
        <div>
          <h1>${esc(seller.name)}</h1>
          <div class="biz">
            ${seller.address ? esc(seller.address) + "<br/>" : ""}
            ${[seller.province, seller.country].filter(Boolean).map(esc).join(", ")}
            ${seller.phone ? `<br/>Ph: ${esc(seller.phone)}` : ""}
            ${seller.ntn ? `<br/>NTN: ${esc(seller.ntn)}` : ""}
          </div>
        </div>
      </div>
      <div class="invoice-meta">
        <div class="kind">${esc(billing.type)}</div>
        <div class="ref">${esc(billing.invoiceRef ?? billing.id.slice(0, 8).toUpperCase())}</div>
        <div class="status" style="color:${statusColor}">${esc(billing.status.replaceAll("_", " "))}</div>
      </div>
    </div>

    <div class="body">
      <div class="boxes${classification.length > 0 ? " triple" : ""}">
        <div class="box">
          <h3>From (Seller)</h3>
          <p class="strong">${esc(seller.name)}</p>
          ${partyLines(seller)}
        </div>
        <div class="box accent">
          <h3>Bill To</h3>
          <p class="strong">${esc(buyer.name)}</p>
          ${partyLines(buyer)}
        </div>
        ${
          classification.length > 0
            ? `<div class="box">
                 <h3>Classification</h3>
                 ${classification
                   .map(
                     ([label, value]) =>
                       `<div class="kv"><span>${esc(label)}</span><span>${esc(value)}</span></div>`,
                   )
                   .join("")}
               </div>`
            : ""
        }
      </div>

      <div class="boxes">
        <div class="box">
          <h3>Invoice Details</h3>
          <div class="kv"><span>Issue date</span><span>${dateStr(billing.issueDate)}</span></div>
          <div class="kv"><span>Due date</span><span>${dateStr(billing.dueDate)}</span></div>
          <div class="kv"><span>Currency</span><span>${esc(currency)}</span></div>
          ${billing.conversionRate ? `<div class="kv"><span>Conversion rate</span><span>${esc(String(billing.conversionRate))}</span></div>` : ""}
        </div>
        <div class="box accent">
          <h3>Payment Status</h3>
          <div class="kv"><span>Status</span><span style="color:${statusColor};font-weight:600">${esc(billing.status.replaceAll("_", " "))}</span></div>
          <div class="kv"><span>Paid to date</span><span>${money(paid, currency)}</span></div>
          <div class="kv"><span>Remaining</span><span>${money(remaining > 0 ? remaining : 0, currency)}</span></div>
          ${billing.attemptedAt ? `<div class="kv"><span>Last updated</span><span>${dateStr(billing.attemptedAt)}</span></div>` : ""}
        </div>
      </div>

      <div class="subject">
        <h2>${esc(billing.title)}</h2>
        ${billing.description ? `<p>${esc(billing.description)}</p>` : ""}
      </div>

      <div class="section-title">Items</div>
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th class="num">Qty</th>
            <th class="num">Unit price</th>
            <th class="num">Amount</th>
            <th>Authority</th>
          </tr>
        </thead>
        <tbody>
          ${
            lineRows ||
            `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px">${esc(billing.title)}</td></tr>`
          }
        </tbody>
      </table>

      <div class="summary">
        <div>
          ${
            bankNotes
              ? `<div class="bank">
                   <h3>Banking Account Details</h3>
                   <pre>${esc(bankNotes)}</pre>
                 </div>`
              : ""
          }
          ${
            billing.notes
              ? `<div class="box notes">
                   <h3>Notes</h3>
                   <p class="muted">${esc(billing.notes)}</p>
                 </div>`
              : ""
          }
        </div>
        <div class="totals-box">
          <div class="row"><span>Subtotal</span><span>${money(totals.subtotal, currency)}</span></div>
          <div class="row"><span>Tax (${esc(String(billing.taxRate ?? 0))}%)</span><span>${money(totals.taxAmount, currency)}</span></div>
          ${totals.extraTax ? `<div class="row"><span>Extra tax</span><span>${money(totals.extraTax, currency)}</span></div>` : ""}
          ${totals.furtherTax ? `<div class="row"><span>Further tax</span><span>${money(totals.furtherTax, currency)}</span></div>` : ""}
          ${totals.bedTax ? `<div class="row"><span>Bed tax</span><span>${money(totals.bedTax, currency)}</span></div>` : ""}
          <div class="row total"><span>Total</span><span>${money(totals.total, currency)}</span></div>
          ${totals.withheld ? `<div class="row"><span>Withheld at source</span><span>-${money(totals.withheld, currency)}</span></div>` : ""}
          ${paid > 0 ? `<div class="row paid"><span>Paid</span><span>-${money(paid, currency)}</span></div>` : ""}
          ${paid > 0 && remaining > 0 ? `<div class="row remaining"><span>Remaining</span><span>${money(remaining, currency)}</span></div>` : ""}
          <div class="row payable"><span>Payable</span><span>${money(totals.payable, currency)}</span></div>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>&copy; ${new Date().getFullYear()} ${esc(seller.companyName ?? seller.name)}</span>
      <span>Generated by Payback Billing — thank you for your business.</span>
    </div>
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
