import { Injectable, NotFoundException } from "@nestjs/common";
import { ETaxAuthority, type IBillingTotals } from "@payback-billing/contracts";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { CompanyInformationService } from "../company-information";
import { BillingsService } from "./billings.service";
import type { BillingEntity, BillingLineItemEntity } from "./entities";

const AUTHORITY_COLOR: Record<ETaxAuthority, string> = {
  [ETaxAuthority.FBR]: "#1d4ed8",
  [ETaxAuthority.PRA]: "#15803d",
  [ETaxAuthority.NONE]: "#6b7280",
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
  ) {}

  async render(billingId: string): Promise<string> {
    const details = await this.billings.getWithDetails(billingId);
    if (!details) throw new NotFoundException("Billing not found");

    const businessId = RequestContext.get("businessId");
    const business = businessId ? await this.businesses.findById(businessId) : null;
    const seller = business?.userId
      ? await this.companyInformation.findByUserId(business.userId)
      : null;

    return this.buildHtml(details, details.lineItems, details.totals, {
      businessName: business?.name ?? seller?.companyName ?? "—",
      companyName: seller?.companyName ?? null,
      ntn: seller?.ntn ?? null,
      address: seller?.companyAddress ?? null,
      phone: seller?.companyPhoneNumber ?? null,
      province: seller?.companyProvince ?? null,
      country: seller?.companyCountry ?? null,
    });
  }

  private buildHtml(
    billing: BillingEntity,
    lineItems: BillingLineItemEntity[],
    totals: IBillingTotals,
    seller: {
      businessName: string;
      companyName: string | null;
      ntn: string | null;
      address: string | null;
      phone: string | null;
      province: string | null;
      country: string | null;
    },
  ): string {
    const recipient = billing.recipientUser;
    const recipientName = recipient
      ? `${recipient.firstName ?? ""} ${recipient.lastName ?? ""}`.trim()
      : "—";

    const lineRows = lineItems
      .map(
        (item) => `
        <tr>
          <td>${esc(item.description)}</td>
          <td class="num">${esc(String(item.quantity))}</td>
          <td class="num">${money(item.unitPrice, billing.billingCurrency)}</td>
          <td class="num">${money(
            Number(item.quantity) * Number(item.unitPrice),
            billing.billingCurrency,
          )}</td>
          <td>
            <span class="badge" style="background:${AUTHORITY_COLOR[item.taxAuthority]}1a;color:${AUTHORITY_COLOR[item.taxAuthority]};border-color:${AUTHORITY_COLOR[item.taxAuthority]}55">
              ${esc(item.taxAuthority)}
            </span>
          </td>
        </tr>`,
      )
      .join("");

    return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Invoice ${esc(billing.invoiceRef ?? billing.id.slice(0, 8))}</title>
<style>
  :root {
    --brand: #4f46e5;
    --brand-light: #eef2ff;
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
    max-width: 820px;
    margin: 0 auto;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.08);
    overflow: hidden;
    border: 1px solid var(--border);
  }
  .letterhead {
    background: linear-gradient(135deg, var(--brand), #7c3aed);
    color: #fff;
    padding: 28px 36px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .letterhead h1 { margin: 0; font-size: 26px; letter-spacing: 0.5px; }
  .letterhead .biz { font-size: 14px; opacity: 0.9; margin-top: 4px; }
  .letterhead .invoice-meta { text-align: right; font-size: 13px; }
  .letterhead .invoice-meta .ref { font-size: 18px; font-weight: 700; }
  .body { padding: 28px 36px; }
  .boxes { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
  .box {
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 14px 16px;
    background: #fafafa;
  }
  .box h3 {
    margin: 0 0 8px;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--brand);
  }
  .box p { margin: 2px 0; font-size: 13px; color: var(--ink); }
  .box p.muted { color: var(--muted); }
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
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    border: 1px solid;
  }
  .totals { margin-top: 20px; display: flex; justify-content: flex-end; }
  .totals-box {
    width: 320px;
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
  .totals-box .row.payable {
    background: var(--brand);
    color: #fff;
    font-weight: 700;
    font-size: 15px;
  }
  .footer {
    padding: 18px 36px 28px;
    font-size: 11px;
    color: var(--muted);
    border-top: 1px dashed var(--border);
  }
  .status {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    background: rgba(255,255,255,0.2);
    font-size: 12px;
    font-weight: 600;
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
      <div>
        <h1>${esc(seller.businessName)}</h1>
        <div class="biz">
          ${seller.address ? esc(seller.address) + "<br/>" : ""}
          ${[seller.province, seller.country].filter(Boolean).map(esc).join(", ")}
          ${seller.phone ? `<br/>${esc(seller.phone)}` : ""}
          ${seller.ntn ? `<br/>NTN: ${esc(seller.ntn)}` : ""}
        </div>
      </div>
      <div class="invoice-meta">
        <div class="ref">${esc(billing.invoiceRef ?? billing.id.slice(0, 8).toUpperCase())}</div>
        <div>${esc(billing.type)}</div>
        <div class="status">${esc(billing.status)}</div>
      </div>
    </div>

    <div class="body">
      <div class="boxes">
        <div class="box">
          <h3>Bill To</h3>
          <p>${esc(recipientName || "—")}</p>
          <p class="muted">${esc(recipient?.email ?? "")}</p>
        </div>
        <div class="box">
          <h3>Invoice Details</h3>
          <p>Issue date: ${dateStr(billing.issueDate)}</p>
          <p>Due date: ${dateStr(billing.dueDate)}</p>
          <p class="muted">Currency: ${esc(billing.billingCurrency)}</p>
        </div>
      </div>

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

      <div class="totals">
        <div class="totals-box">
          <div class="row"><span>Subtotal</span><span>${money(totals.subtotal, billing.billingCurrency)}</span></div>
          <div class="row"><span>Tax (${esc(String(billing.taxRate ?? 0))}%)</span><span>${money(totals.taxAmount, billing.billingCurrency)}</span></div>
          ${totals.extraTax ? `<div class="row"><span>Extra tax</span><span>${money(totals.extraTax, billing.billingCurrency)}</span></div>` : ""}
          ${totals.furtherTax ? `<div class="row"><span>Further tax</span><span>${money(totals.furtherTax, billing.billingCurrency)}</span></div>` : ""}
          ${totals.bedTax ? `<div class="row"><span>Bed tax</span><span>${money(totals.bedTax, billing.billingCurrency)}</span></div>` : ""}
          <div class="row total"><span>Total</span><span>${money(totals.total, billing.billingCurrency)}</span></div>
          ${totals.withheld ? `<div class="row"><span>Withheld at source</span><span>-${money(totals.withheld, billing.billingCurrency)}</span></div>` : ""}
          <div class="row payable"><span>Payable</span><span>${money(totals.payable, billing.billingCurrency)}</span></div>
        </div>
      </div>
    </div>

    <div class="footer">
      ${billing.notes ? `<p>${esc(billing.notes)}</p>` : ""}
      <p>Generated by Payback Billing — thank you for your business.</p>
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
