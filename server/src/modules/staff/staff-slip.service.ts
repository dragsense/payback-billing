import { Injectable } from "@nestjs/common";
import {
  EStaffPayType,
  type IStaffSlip,
  type TStaffSlipQuery,
} from "@payback-billing/contracts";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { FileUploadEntity } from "../../common/file-upload/entities/file-upload.entity";
import { CompaniesService } from "../companies";
import { StaffService } from "./staff.service";

/** Who is paying — the top of the slip, the same details an invoice prints. */
type Letterhead = {
  name: string;
  ntn: string | null;
  strn: string | null;
  address: string | null;
  phone: string | null;
  logoUrl: string | null;
};

/**
 * The monthly slip as a standalone HTML page, served as raw `text/html` so the
 * browser can print it straight to paper or PDF. Keeping the print layout here
 * means the app itself needs no print stylesheet.
 */
@Injectable()
export class StaffSlipService {
  constructor(
    private readonly staff: StaffService,
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly entityService: EntityService,
  ) {}

  async render(id: string, query: TStaffSlipQuery): Promise<string> {
    const [slip, letterhead] = await Promise.all([
      this.staff.slip(id, query),
      this.letterhead(),
    ]);
    return buildHtml(slip, letterhead);
  }

  /**
   * The business the staff member works for, as its invoices show it: the
   * business's own company — name, tax numbers, address, phone, logo — and
   * the bare business name where it has set up no company.
   */
  private async letterhead(): Promise<Letterhead | null> {
    const tenantId = RequestContext.get("tenantId");
    const business = tenantId
      ? await this.businesses.findByTenantId(tenantId)
      : null;
    if (!business) return null;
    const company = await this.companies.findForBusiness(business.id);
    // Read straight from the table, as the invoice does: the file service
    // scopes by uploader, and the logo is usually the owner's upload.
    const logo = company?.companyLogoId
      ? await this.entityService
          .getRepository(FileUploadEntity)
          .findOne({ where: { id: company.companyLogoId } })
          .catch(() => null)
      : null;
    return {
      name: company?.companyName ?? business.name,
      ntn: company?.ntn ?? null,
      strn: company?.strn ?? null,
      address: company?.companyAddress ?? null,
      phone: company?.companyPhoneNumber ?? null,
      logoUrl: logo?.url || null,
    };
  }
}

function buildHtml(slip: IStaffSlip, letterhead: Letterhead | null): string {
  const money = (value: number) =>
    `${slip.currencySymbol}${value.toLocaleString("en-GB", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const business = letterhead
    ? [
        letterhead.address,
        letterhead.phone,
        letterhead.ntn ? `NTN: ${letterhead.ntn}` : null,
        letterhead.strn ? `STRN: ${letterhead.strn}` : null,
      ]
        .filter((value): value is string => Boolean(value))
        .map((value) => `<div class="meta">${esc(value)}</div>`)
        .join("")
    : "";
  const head = letterhead
    ? `<div class="head">
      <div>
        <div class="shop">${esc(letterhead.name)}</div>
        ${business}
      </div>
      ${letterhead.logoUrl ? `<img class="logo" src="${esc(letterhead.logoUrl)}" alt="">` : ""}
    </div>`
    : "";
  // The slip covers one pay type, which need not be how they are paid today —
  // the rate is only quoted where it is still the hourly one.
  const payTypeLabel =
    slip.payType === EStaffPayType.HOURLY
      ? slip.staff.payType === EStaffPayType.HOURLY
        ? `Hourly — ${money(slip.staff.salary)} / hour`
        : "Hourly"
      : slip.payType === EStaffPayType.ON_DEMAND
        ? "On demand"
        : "Monthly salary";
  const overpaid = slip.remaining < 0;

  const rows: [string, string, string?][] = [
    ...(slip.hours !== null
      ? [["Hours worked", String(slip.hours)] as [string, string]]
      : []),
    ["Total amount", money(slip.total)],
    ["Paid amount", money(slip.paid), "paid"],
    [
      overpaid ? "Paid over total" : "Remaining amount",
      money(Math.abs(slip.remaining)),
      overpaid ? "over" : "due",
    ],
  ];

  const rowsHtml = rows
    .map(
      ([label, value, tone]) =>
        `<div class="row ${tone ?? ""}"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`,
    )
    .join("");

  const meta = [slip.staff.specialization, slip.staff.email]
    .filter((value): value is string => Boolean(value))
    .map(esc)
    .join(" &middot; ");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Salary slip — ${esc(slip.staff.name)} — ${esc(monthLabel(slip.month))}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 24px;
    background: #f5f5f4;
    color: #1c1917;
    font: 14px/1.5 ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  }
  .sheet {
    max-width: 640px;
    margin: 0 auto;
    padding: 32px;
    background: #fff;
    border: 1px solid #e7e5e4;
    border-radius: 8px;
  }
  .head { display: flex; justify-content: space-between; gap: 24px;
          padding-bottom: 16px; margin-bottom: 20px;
          border-bottom: 1px solid #e7e5e4; }
  .shop { font-size: 18px; font-weight: 700; letter-spacing: -0.01em; }
  .logo { max-height: 64px; max-width: 160px; object-fit: contain; }
  .title { font-size: 12px; text-transform: uppercase;
           letter-spacing: 0.08em; color: #78716c; }
  .who { margin: 16px 0 4px; font-size: 18px; font-weight: 700; }
  .meta { color: #57534e; font-size: 13px; }
  .month { margin-top: 24px; font-size: 12px; font-weight: 600;
           text-transform: uppercase; letter-spacing: 0.08em; color: #78716c; }
  .rows { margin-top: 8px; border-top: 1px solid #e7e5e4; }
  .row { display: flex; justify-content: space-between; gap: 16px;
         padding: 10px 0; border-bottom: 1px solid #f5f5f4; }
  .row span { color: #57534e; }
  .row strong { font-variant-numeric: tabular-nums; }
  .row.paid, .row.due, .row.over { font-weight: 600; }
  .row.paid span, .row.due span, .row.over span { color: #1c1917; }
  .row.paid strong { color: #15803d; }
  .row.due strong { color: #b45309; }
  .row.over strong { color: #be123c; }
  .sign { display: flex; justify-content: space-between; gap: 32px;
          margin-top: 48px; }
  .sign div { flex: 1; border-top: 1px solid #d6d3d1; padding-top: 6px;
              font-size: 12px; color: #78716c; }
  .actions { max-width: 640px; margin: 0 auto 16px; text-align: right; }
  .actions button {
    padding: 8px 16px; font: inherit; font-weight: 500; color: #fff;
    background: #1c1917; border: 0; border-radius: 6px; cursor: pointer;
  }
  @page { margin: 16mm; }
  @media print {
    body { padding: 0; background: #fff; }
    .sheet { max-width: none; padding: 0; border: 0; border-radius: 0; }
    .actions { display: none; }
  }
</style>
</head>
<body>
  <div class="actions"><button type="button" onclick="window.print()">Print</button></div>
  <div class="sheet">
    ${head}
    <div class="title">Salary slip</div>

    <div class="who">${esc(slip.staff.name)}</div>
    ${meta ? `<div class="meta">${meta}</div>` : ""}
    <div class="meta">${esc(payTypeLabel)}</div>

    <div class="month">${esc(monthLabel(slip.month))}</div>
    <div class="rows">${rowsHtml}</div>

    <div class="sign">
      <div>Received by</div>
      <div>Authorised by</div>
    </div>
  </div>
</body>
</html>`;
}

function monthLabel(month: string): string {
  const [year, index] = month.split("-").map(Number);
  if (!year || !index) return month;
  return new Date(Date.UTC(year, index - 1, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Everything interpolated into the page is business data — escape it all. */
function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
