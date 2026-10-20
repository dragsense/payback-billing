import { existsSync, readFileSync } from "node:fs";
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  EBillingStatus,
  billingDisplayStatus,
  EIntegrationEnvironment,
  EIntegrationSubmissionStatus,
  EIntegrationType,
  amountInWords,
  type IBillingTotals,
  type TBillingInvoiceSettings,
  formatQuantity,
  lineAmount,
} from "@payback-billing/contracts";
import * as QRCode from "qrcode";
import { ConfigService } from "@nestjs/config";
import { IsNull } from "typeorm";
import type { TaxAuthoritiesConfig } from "../../config";
import { assetPath } from "../../common/assets";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { FileUploadEntity } from "../../common/file-upload/entities/file-upload.entity";
import { BillingTaxFilingEntity } from "../business-integrations/entities/billing-tax-filing.entity";
import { BusinessIntegrationEntity } from "../business-integrations/entities/business-integration.entity";
import { BusinessThemeEntity } from "../business-themes/entities";
import { CompaniesService } from "../companies";
import { BillingsService } from "./billings.service";
import type { BillingEntity, BillingLineItemEntity } from "./entities";
import { praVerifyLink } from "./services/integrations/pra-invoice";

const STATUS_COLOR: Record<EBillingStatus, string> = {
  [EBillingStatus.PENDING]: "#b45309",
  [EBillingStatus.PAID]: "#15803d",
  [EBillingStatus.PARTIALLY_PAID]: "#0e7490",
  [EBillingStatus.OVERDUE]: "#b91c1c",
  [EBillingStatus.CANCELLED]: "#6b7280",
  [EBillingStatus.REFUNDED]: "#7c3aed",
  [EBillingStatus.FAILED]: "#b91c1c",
};

/** Payback Billing's own colours — used when a business has set none. */
const DEFAULT_ACCENT = "#1800a0";
const DEFAULT_ACCENT_2 = "#fca014";

/** What a tax-authority copy of the invoice adds to the plain one. */
type TaxIdentity = {
  type: EIntegrationType;
  /** Invoice numbers the authority issued for this billing. */
  invoices: string[];
  /** Those numbers as a QR code (data URL), as Payback printed them. */
  qrDataUrl: string | null;
  /** The authority's logo (data URL) — only FBR has one. */
  logoDataUrl: string | null;
  /** Numbers from the authority's sandbox account — labelled as such. */
  isSandbox: boolean;
};

type Branding = { accent: string; accent2: string };

/** The billing's total in another currency, printed under the grand total. */
type Conversion = { currency: string; rate: number };

type Party = {
  name: string;
  companyName: string | null;
  ntn: string | null;
  strn: string | null;
  address: string | null;
  phone: string | null;
  /** The company's own email. */
  email: string | null;
  /** The name of the user who owns the company. */
  ownerName: string | null;
};

/**
 * Letterhead-style HTML invoice, laid out as the Payback invoice and
 * coloured with the Payback Billing brand — served as raw `text/html`
 * (print-to-PDF from the browser).
 */
@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(
    private readonly billings: BillingsService,
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly entityService: EntityService,
    private readonly config: ConfigService,
  ) {}

  /**
   * `integrationType` asks for the copy filed with that tax authority: the
   * seller becomes the identity the business files under with it, and the
   * authority's invoice numbers, QR code and logo are printed. A billing that
   * was never filed there renders as the plain invoice.
   *
   * `environment: SANDBOX` prints the numbers the authority's sandbox account issued
   * instead, labelled as sandbox numbers. The plain invoice only ever shows live
   * ones.
   */
  async render(
    billingId: string,
    options?: {
      integrationType?: EIntegrationType | null;
      environment?: EIntegrationEnvironment | null;
    },
  ): Promise<string> {
    const details = await this.billings.getWithDetails(billingId);
    if (!details) throw new NotFoundException("Billing not found");

    // The business that issued it is the one owning the billing's tenant —
    // not whoever is looking (a client or the platform owner has no business
    // of their own in context, and the invoice would lose its seller and logo).
    const contextBusinessId = RequestContext.get("businessId");
    const business = details.tenantId
      ? await this.businesses.findByTenantId(details.tenantId)
      : contextBusinessId
        ? await this.businesses.findById(contextBusinessId)
        : null;
    const type = options?.integrationType ?? null;
    // Sandbox numbers only on a tax-authority copy that asked for them.
    const environment =
      type && options?.environment === EIntegrationEnvironment.SANDBOX
        ? EIntegrationEnvironment.SANDBOX
        : EIntegrationEnvironment.PRODUCTION;
    const tax = type
      ? await this.taxIdentity(details.id, type, environment)
      : null;
    // A tax copy exists only once that account has accepted the invoice.
    if (type && !tax) {
      throw new BadRequestException(
        `This billing has not been submitted to ${type} (${environment.toLowerCase()}) — there is no ${type} tax invoice for it yet`,
      );
    }
    const fbrIdentity =
      type === EIntegrationType.FBR
        ? tax
        : await this.taxIdentity(details.id, EIntegrationType.FBR, environment);
    const fbrInvoiceNo = this.fbrInvoiceNumber(fbrIdentity?.invoices ?? []);

    // Seller: the business's own company — or, on a tax-authority copy, the
    // seller identity the business files under with that authority.
    const integration =
      business && type
        ? await this.entityService
            .getRepository(BusinessIntegrationEntity)
            .findOne({
              where: { businessId: business.id, type, deletedAt: IsNull() },
            })
        : null;
    // An integration with no seller company of its own still prints a seller —
    // the business's company — rather than an empty letterhead.
    const sellerCompany = business
      ? ((integration
          ? await this.companies.findForIntegration(integration.companyId)
          : null) ?? (await this.companies.findForBusiness(business.id)))
      : null;
    const theme = business
      ? await this.entityService
          .getRepository(BusinessThemeEntity)
          .findOne({
            where: { businessId: business.id },
            relations: ["logoLight"],
          })
          .catch(() => null)
      : null;

    return this.renderParties(details, {
      seller: {
        name: sellerCompany?.companyName ?? business?.name ?? "Company",
        companyName: sellerCompany?.companyName ?? null,
        ntn: sellerCompany?.ntn ?? null,
        strn: sellerCompany?.strn ?? null,
        address: sellerCompany?.companyAddress ?? null,
        phone: sellerCompany?.companyPhoneNumber ?? null,
        email: sellerCompany?.companyEmail ?? null,
        ownerName: this.fullName(sellerCompany?.user),
      },
      // The company's own logo, else the one the business set for its portal.
      logoUrl:
        (await this.resolveLogoUrl(sellerCompany?.companyLogoId ?? null)) ??
        theme?.logoLight?.url ??
        null,
      bankNotes: sellerCompany?.bankNotes ?? null,
      branding: {
        accent: cssColor(theme?.primaryColorLight) ?? DEFAULT_ACCENT,
        accent2: cssColor(theme?.secondaryColorLight) ?? DEFAULT_ACCENT_2,
      },
      tax,
      taxType: type,
      fbrInvoiceNo,
      conversion: await this.conversion(details, type, environment),
    });
  }

  /**
   * What the total converts to: on a tax-authority copy, that filing's rate
   * into the authority's currency; otherwise the billing's own rate into the
   * currency it was saved against. None when there is no rate or nothing to
   * convert.
   */
  private async conversion(
    billing: BillingEntity,
    type: EIntegrationType | null,
    /** The account whose copy is printed — its own filing holds the rate. */
    environment: EIntegrationEnvironment,
  ): Promise<Conversion | null> {
    const target = type
      ? await this.entityService
          .getRepository(BillingTaxFilingEntity)
          .findOne({
            where: {
              billingId: billing.id,
              type,
              environment,
              deletedAt: IsNull(),
            },
          })
          .then((row) =>
            row?.currency
              ? { currency: row.currency, rate: Number(row.conversionRate) }
              : null,
          )
      : billing.conversionCurrency
        ? {
            currency: billing.conversionCurrency,
            rate: Number(billing.conversionRate),
          }
        : null;
    if (!target || !target.rate || target.currency === billing.billingCurrency) {
      return null;
    }
    return target;
  }

  private fbrInvoiceNumber(invoices: string[]): string | null {
    const numbers = [
      ...new Set(
        invoices
          .filter(Boolean)
          .map((invoice) => String(invoice).replace(/-\d{1,3}$/, "")),
      ),
    ];
    return numbers.length ? numbers.join(", ") : null;
  }

  private fullName(
    user: { firstName?: string | null; lastName?: string | null } | null | undefined,
  ): string | null {
    return `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || null;
  }

  /**
   * The filing of this billing with one authority, if it went through: the
   * numbers it issued, and Payback's QR code of them — from the live account,
   * or from the sandbox one when that is asked for.
   */
  private async taxIdentity(
    billingId: string,
    type: EIntegrationType,
    environment: EIntegrationEnvironment,
  ): Promise<TaxIdentity | null> {
    const isSandbox = environment === EIntegrationEnvironment.SANDBOX;
    const row = await this.entityService
      .getRepository(BillingTaxFilingEntity)
      .findOne({
        where: {
          billingId,
          type,
          environment,
          status: EIntegrationSubmissionStatus.SUBMITTED,
          deletedAt: IsNull(),
        },
      });
    const invoices = (row?.invoices ?? []).filter(Boolean);
    if (!row || invoices.length === 0) return null;

    let qrDataUrl: string | null = null;
    try {
      // An authority with a verification page gets a QR that opens it for the
      // invoice; otherwise the QR carries the invoice numbers themselves.
      const verifyUrl =
        this.config.getOrThrow<TaxAuthoritiesConfig>("taxAuthorities")
          .authorities[type].verifyUrl;
      const qrText = verifyUrl
        ? praVerifyLink(verifyUrl, invoices[0])
        : JSON.stringify(invoices);
      qrDataUrl = await QRCode.toDataURL(qrText, {
        width: 96,
        margin: 1,
      });
    } catch (error) {
      this.logger.warn(
        `QR for billing ${billingId} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    return {
      type,
      invoices,
      qrDataUrl,
      logoDataUrl: type === EIntegrationType.FBR ? fbrLogoDataUrl() : null,
      isSandbox,
    };
  }

  /** Adds the buyer (the company the billing names) and builds the HTML. */
  private renderParties(
    details: NonNullable<
      Awaited<ReturnType<BillingsService["getWithDetails"]>>
    >,
    opts: {
      seller: Party;
      logoUrl: string | null;
      bankNotes: string | null;
      branding: Branding;
      tax: TaxIdentity | null;
      taxType: EIntegrationType | null;
      fbrInvoiceNo: string | null;
      conversion: Conversion | null;
    },
  ): string {
    // Buyer: the company the invoice names, and its owning portal user.
    const buyerCompany = details.company ?? null;
    const recipient = details.company?.user;
    const buyer: Party = {
      name: buyerCompany?.companyName ?? "",
      companyName: buyerCompany?.companyName ?? null,
      ntn: buyerCompany?.ntn ?? null,
      strn: buyerCompany?.strn ?? null,
      address: buyerCompany?.companyAddress ?? null,
      phone: buyerCompany?.companyPhoneNumber ?? null,
      email: buyerCompany?.companyEmail ?? null,
      ownerName: this.fullName(recipient),
    };

    return this.buildHtml(details, details.lineItems, details.totals, {
      seller: opts.seller,
      buyer,
      logoUrl: opts.logoUrl,
      bankNotes: opts.bankNotes,
      branding: opts.branding,
      tax: opts.tax,
      taxType: opts.taxType,
      fbrInvoiceNo: opts.fbrInvoiceNo,
      conversion: opts.conversion,
    });
  }

  /**
   * Stored file id → its public URL. Read straight from the table: the file
   * service scopes by tenant and by who uploaded, and a logo uploaded by the
   * business owner (no tenant) would then be "not found" for everyone inside
   * the business — which is how invoices lost their logo.
   */
  private async resolveLogoUrl(fileId: string | null): Promise<string | null> {
    if (!fileId) return null;
    try {
      const file = await this.entityService
        .getRepository(FileUploadEntity)
        .findOne({ where: { id: fileId } });
      return file?.url || null;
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
      branding: Branding;
      tax: TaxIdentity | null;
      taxType: EIntegrationType | null;
      fbrInvoiceNo: string | null;
      conversion: Conversion | null;
    },
  ): string {
    const {
      seller,
      buyer,
      logoUrl,
      bankNotes,
      branding,
      tax,
      taxType,
      fbrInvoiceNo,
      conversion,
    } = context;
    const currency = billing.billingCurrency;
    const fmt = (value: number | string) => money(value, currency);
    const settings: TBillingInvoiceSettings = billing.invoiceSettings ?? {};
    // Space above the sheet, so a pre-printed letterhead can be cleared.
    // Payback's default is 72px; clamped to the schema's 0–200 either way.
    const topSpacing = Math.min(
      Math.max(Number(settings.topSpacing ?? 72) || 0, 0),
      200,
    );

    // Hidden paid rows read as nothing paid, which drops Remaining too.
    const paid = settings.hidePaidAmount ? 0 : Number(billing.paidAmount) || 0;
    const remaining = Math.round((totals.grandTotal - paid) * 100) / 100;
    // How it stands on its money is worked out here, not read from a column.
    const displayStatus = billingDisplayStatus(billing);
    const statusColor = STATUS_COLOR[displayStatus] ?? "#6b7280";
    const statusLabel = displayStatus.replaceAll("_", " ");
    const hasTaxableItems = lineItems.some((item) => item.isTaxable);
    const hasSellerCnic = /^\d{13}$/.test(seller.ntn ?? "");
    const hasBuyerCnic = /^\d{13}$/.test(buyer.ntn ?? "");
    const showSellerOwnerName = !settings.hideSellerOwnerName;
    const showBuyerOwnerName = !settings.hideBuyerOwnerName;
    const hasSellerInfo = Boolean(
      (seller.ownerName && showSellerOwnerName) ||
        (seller.address && !settings.hideSellerAddress) ||
        (seller.email && !settings.hideSellerEmail) ||
        (seller.phone && !settings.hideSellerPhone) ||
        (seller.ntn && !settings.hideSellerNtn) ||
        (seller.strn && !settings.hideSellerStrn),
    );
    // The copy that was asked for decides the heading — filed yet or not.
    const invoiceTitle = taxType ? "Sales Tax Invoice" : "Commercial Invoice";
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
            <td class="c-center">${esc(formatQuantity(item.quantity))}</td>
            <td class="c-right">${money(item.unitPrice, currency, 8)}</td>
            <td class="c-right c-strong">${fmt(lineAmount(item.quantity, item.unitPrice))}</td>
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
          : "",
      totals.extraTaxRate && !settings.hideExtraTax
        ? `<div class="t-row"><span>Extra Tax (${totals.extraTaxRate}%)</span><span>${fmt(totals.extraTaxAmount)}</span></div>`
        : "",
      totals.furtherTaxRate && !settings.hideFurtherTax
        ? `<div class="t-row"><span>Further Tax (${totals.furtherTaxRate}%)</span><span>${fmt(totals.furtherTaxAmount)}</span></div>`
        : "",
      totals.withholdingRate && !settings.hideStWithheld
        ? `<div class="t-row"><span>ST Withheld at Source (${totals.withholdingRate}%)</span><span>-${fmt(totals.withholdingAmount)}</span></div>`
        : "",
    ].join("");

    // Bed tax is on the line items before any tax; the discount comes off the
    // total that includes it.
    const bedTaxRowHtml = totals.bedTaxRate
      ? `<div class="t-row"><span>Bed Tax (${totals.bedTaxRate}%)</span><span>${fmt(totals.bedTaxAmount)}</span></div>`
      : "";
    const discountRowHtml =
      totals.discountRate && !settings.hideDiscount
        ? `<div class="t-row"><span>Discount (${totals.discountRate}%)</span><span>-${fmt(totals.discountAmount)}</span></div>`
        : "";

    // The block reads top to bottom the way it is worked out:
    //   taxable items → their taxes → taxable total → non-taxable items
    //   → bed tax → total of it all → discount → grand total.
    // With no taxable item there are no taxes at all: subtotal, bed tax, then
    // the discount.
    const hasNonTaxable = hasTaxableItems && totals.nonTaxableSubtotal > 0;
    const band = (label: string, value: number) =>
      `<div class="t-row t-subtotal"><span>${label}</span><span>${fmt(value)}</span></div>`;
    const plain = (label: string, value: number) =>
      `<div class="t-row"><span>${label}</span><span>${fmt(value)}</span></div>`;
    // The total is only worth its own line when something follows it or it
    // sums two groups — otherwise the grand total says the same thing.
    const totalBandHtml =
      hasNonTaxable || discountRowHtml
        ? band("Total", totals.combinedTotal)
        : "";
    const totalsRowsHtml = !hasTaxableItems
      ? [
          plain("Subtotal", totals.subtotal),
          bedTaxRowHtml,
          totalBandHtml,
          discountRowHtml,
        ].join("")
      : [
          plain(
            hasNonTaxable ? "Subtotal (Taxable Items)" : "Subtotal",
            totals.taxableSubtotal,
          ),
          taxRowsHtml,
          hasNonTaxable
            ? [
                band("Taxable Total", totals.total),
                plain("Subtotal (Non-taxable Items)", totals.nonTaxableSubtotal),
              ].join("")
            : "",
          bedTaxRowHtml,
          totalBandHtml,
          discountRowHtml,
        ].join("");

    // ── Conversion ──────────────────────────────────────────────────────────
    const conversionRowsHtml =
      conversion && !settings.hideConversion
        ? [
            `<div class="t-row"><span>Conversion Rate</span><span>1 ${esc(currency)} = ${esc(String(Number(conversion.rate.toFixed(6))))} ${esc(conversion.currency)}</span></div>`,
            `<div class="t-row t-subtotal"><span>Grand Total (${esc(conversion.currency)})</span><span>${money(totals.grandTotal * conversion.rate, conversion.currency)}</span></div>`,
          ].join("")
        : "";

    // ── Invoice meta rows (right-hand panel) ────────────────────────────────
    const metaRows: [string, string][] = [
      ["Invoice No", invoiceNo],
      ...(fbrInvoiceNo
        ? [
            [
              tax?.isSandbox ? "FBR Invoice No (Sandbox)" : "FBR Invoice No",
              fbrInvoiceNo,
            ] as [string, string],
          ]
        : []),
      // The numbers the tax authority issued, on its copy of the invoice.
      ...(tax && tax.type !== EIntegrationType.FBR
        ? tax.invoices.map(
            (number, index) =>
              [
                `${tax.type} Invoice No${tax.invoices.length > 1 ? ` ${index + 1}` : ""}${tax.isSandbox ? " (Sandbox)" : ""}`,
                number,
              ] as [string, string],
          )
        : []),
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
    /*
     * The business's own colours (its portal theme), or Payback Billing's
     * royal blue and logo orange when it has set none. Only the two accents
     * come from the brand; every tint is mixed from them at a fixed, light
     * strength, so the sheet prints the same weight whatever the colours are
     * and text stays dark ink on a pale band.
     */
    :root {
      --ink: #1c1936;
      --accent: ${branding.accent};
      --accent-2: ${branding.accent2};
      --rule: #8b88a6;
      --rule-soft: #c8c5dc;
      --text: #1c1936;
      --muted: #1c1936;
      --band: #f6f5fb;
      /* Fallback tints for a browser without color-mix(). */
      --band-accent: #fff4e2;
      --band-blue: #edebf9;
      --band-row: #fffaf1;
      --font: Inter, Geist, 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    }
    @supports (color: color-mix(in srgb, red 50%, white)) {
      :root {
        --band-blue: color-mix(in srgb, var(--accent) 8%, #fff);
        --band-accent: color-mix(in srgb, var(--accent-2) 12%, #fff);
        --band-row: color-mix(in srgb, var(--accent-2) 5%, #fff);
        --rule: color-mix(in srgb, var(--accent) 22%, #8b88a6);
        --rule-soft: color-mix(in srgb, var(--accent) 12%, #d9d7e6);
      }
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
    .company-logo { height: 62px; width: auto; max-width: 150px; flex-shrink: 0; object-fit: contain; }

    .company-name { font-size: 20px; font-weight: 700; color: var(--ink); letter-spacing: -0.01em; }
    .company-line { font-size: 13px; color: var(--ink); margin-top: 1px; }
    .company-line b { color: var(--ink); font-weight: 700; }
    .doc-title { text-align: right; flex-shrink: 0; }
    .doc-title h1 {
      font-size: 21px; font-weight: 700; color: var(--accent); text-transform: uppercase;
      letter-spacing: 0.12em; line-height: 1.2;
    }
    .status {
      display: inline-block; margin-top: 8px; padding: 3px 12px; border-radius: 999px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
    }
    /* Tax authority: its logo and the QR code of the numbers it issued. */
    .tax-id { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 10px; }
    .tax-id img { height: 68px; width: auto; }
    .tax-id .tax-qr { height: 76px; width: 76px; border: 1px solid var(--rule-soft); background: #fff; padding: 2px; }
    .tax-id .tax-name {
      font-size: 13px; font-weight: 700; letter-spacing: 0.12em; color: var(--accent);
      border: 1px solid var(--accent); padding: 4px 10px;
    }

    /* Parties + meta */
    .parties { display: flex; gap: 0; flex-wrap: wrap; border-bottom: 1px solid var(--rule); }
    .card { flex: 1 1 280px; padding: 16px 28px; min-width: 0; }
    .bill-to { background: var(--band-accent); }
    .meta { background: var(--band-blue); border-left: 1px solid var(--rule); flex: 0 1 320px; }
    .label {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;
      color: var(--accent); margin-bottom: 8px;
    }
    .seller-label { margin-bottom: 6px; }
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
    .row-alt td { background: var(--band-row); }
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
    .t-total span:last-child { color: var(--accent); font-size: 19px; font-weight: 700; }
    .t-subtotal { background: var(--band-blue); }
    .t-subtotal span:first-child { color: var(--ink); font-weight: 600; }
    .t-words { padding: 8px 14px; font-size: 11px; color: var(--muted); }
    .t-words strong { display: block; color: var(--ink); font-weight: 600; margin-top: 2px; }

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
    /* A sandbox copy is never a real tax invoice — say so across the page. */
    .sandbox-watermark {
      position: fixed; inset: 0; display: flex; align-items: center;
      justify-content: center; pointer-events: none; z-index: 50;
      font-size: 120px; font-weight: 800; letter-spacing: 12px;
      color: rgba(220, 38, 38, 0.12); transform: rotate(-30deg);
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    @page { size: A4; margin: 0; }
    @media print {
      body { background: #fff; padding: 12mm; }
      .invoice { border: 1px solid var(--rule); max-width: 100%; }
      tr, .totals, .bank-box, .extra-info, .letterhead { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  ${tax?.isSandbox ? '<div class="sandbox-watermark">SANDBOX</div>' : ""}
  <div class="invoice">
    <!-- Letterhead -->
    <div class="letterhead">
      <div class="company">
        ${logoUrl ? `<img class="company-logo" src="${esc(logoUrl)}" alt="${esc(seller.name)}" onerror="this.style.display='none'" />` : ""}
        <div>
          ${hasSellerInfo ? '<div class="label seller-label">Seller Information</div>' : ""}
          <div class="company-name">${esc(seller.name)}</div>
          ${seller.ownerName && showSellerOwnerName ? `<div class="company-line">${esc(seller.ownerName)}</div>` : ""}
          ${seller.address && !settings.hideSellerAddress ? `<div class="company-line">${esc(seller.address)}</div>` : ""}
          ${seller.email && !settings.hideSellerEmail ? `<div class="company-line"><b>Email:</b> ${esc(seller.email)}</div>` : ""}
          ${seller.phone && !settings.hideSellerPhone ? `<div class="company-line"><b>Contact No:</b> ${esc(seller.phone)}</div>` : ""}
          ${seller.ntn && !settings.hideSellerNtn ? `<div class="company-line"><b>${hasSellerCnic ? "CNIC:" : "NTN:"}</b> ${esc(seller.ntn)}</div>` : ""}
          ${seller.strn && !settings.hideSellerStrn ? `<div class="company-line"><b>STRN:</b> ${esc(seller.strn)}</div>` : ""}
        </div>
      </div>
      <div class="doc-title">
        <h1>${invoiceTitle}</h1>
        ${settings.hideStatus ? "" : `<span class="status" style="background:${statusColor}1a;color:${statusColor};border:1px solid ${statusColor}40;">${esc(statusLabel)}</span>`}
        ${tax ? `
        <div class="tax-id">
          ${tax.logoDataUrl ? `<img src="${tax.logoDataUrl}" alt="${tax.type}" />` : `<span class="tax-name">${tax.type}</span>`}
          ${tax.qrDataUrl ? `<img class="tax-qr" src="${tax.qrDataUrl}" alt="${tax.type} QR" />` : ""}
        </div>` : ""}
      </div>
    </div>

    <!-- Bill To + Invoice details -->
    <div class="parties">
      <div class="card bill-to">
        <div class="label">Buyer Information</div>
        ${buyer.companyName ? `<div class="party-name">${esc(buyer.companyName)}</div>` : ""}
        ${showBuyerOwnerName ? partyLine(null, buyer.ownerName) : ""}
        ${settings.hideClientEmail ? "" : partyLine("Email", buyer.email)}
        ${settings.hideClientAddress ? "" : partyLine(null, buyer.address)}
        ${settings.hideClientPhone ? "" : partyLine("Contact No", buyer.phone)}
        ${settings.hideClientNtn ? "" : partyLine(hasBuyerCnic ? "CNIC" : "NTN", buyer.ntn)}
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
              <th class="c-num">S.No</th>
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
        ${totalsRowsHtml}
        ${paid > 0 ? `<div class="t-row t-paid"><span>Paid Amount</span><span>${fmt(paid)}</span></div>` : ""}
        ${remaining > 0 && paid > 0 ? `<div class="t-row t-remaining"><span>Remaining</span><span>${fmt(remaining)}</span></div>` : ""}
        <div class="t-row t-total"><span>Grand Total</span><span>${fmt(totals.grandTotal)}</span></div>
        ${conversionRowsHtml}
        ${settings.hideAmountInWords ? "" : `<div class="t-words"><span>Amount (In Words)</span><strong>${esc(amountInWords(totals.grandTotal, currency))}</strong></div>`}
      </div>
    </div>

    <!-- Auto-generated note -->
    ${settings.hideAutoNote ? "" : '<div class="auto-note">This is a system-generated invoice and does not require a signature.</div>'}
  </div>
</body>
</html>`;
  }
}

/**
 * A colour from the business's theme, if it is one — hex, or a functional
 * notation such as `oklch(...)`. It is written into a stylesheet, so anything
 * that could break out of a declaration is refused.
 */
function cssColor(value: string | null | undefined): string | null {
  const color = String(value ?? "").trim();
  if (!color || color.length > 50) return null;
  return /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]+\([0-9a-zA-Z.,%\s/+-]+\))$/.test(color)
    ? color
    : null;
}

let fbrLogoCache: string | null | undefined;
/** The FBR logo as a data URL, so the invoice needs no second request. */
function fbrLogoDataUrl(): string | null {
  if (fbrLogoCache !== undefined) return fbrLogoCache;
  const file = assetPath("fbr-logo.png");
  fbrLogoCache = existsSync(file)
    ? `data:image/png;base64,${readFileSync(file).toString("base64")}`
    : null;
  return fbrLogoCache;
}

function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** `maxDecimals` above 2 shows a unit price in full (stored to 8). */
function money(value: number | string, currency: string, maxDecimals = 2): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: maxDecimals })} ${currency}`;
}

function dateStr(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/**
 * The invoice as opened in a browser tab: the same document with a small bar
 * to zoom and print it, as the old Payback viewer had. Added only on that
 * route — the emailed invoice is the bare document.
 *
 * The zoom is applied to the invoice itself, so the printed page comes out at
 * the size shown; the bar is hidden on paper.
 */
export function withInvoiceToolbar(html: string): string {
  const toolbar = `
  <style>
    .viewer-bar {
      position: fixed; top: 12px; right: 12px; z-index: 10;
      display: flex; align-items: center; gap: 6px;
      padding: 6px 8px; border-radius: 10px;
      background: #fff; border: 1px solid #d8dbe2;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.12);
      font: 13px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    .viewer-bar button {
      min-width: 32px; height: 32px; padding: 0 10px;
      border: 1px solid #d8dbe2; border-radius: 7px;
      background: #fff; color: #1f2937; font: inherit; cursor: pointer;
    }
    .viewer-bar button:hover:not(:disabled) { background: #f3f4f6; }
    .viewer-bar button:disabled { opacity: 0.45; cursor: default; }
    .viewer-bar .viewer-print { background: #1f2937; border-color: #1f2937; color: #fff; }
    .viewer-bar .viewer-print:hover:not(:disabled) { background: #111827; }
    .viewer-bar .viewer-zoom { width: 46px; text-align: center; color: #6b7280; font-variant-numeric: tabular-nums; }
    @media print { .viewer-bar { display: none !important; } }
  </style>
  <div class="viewer-bar">
    <button type="button" id="viewer-zoom-out" title="Zoom out" aria-label="Zoom out">&minus;</button>
    <span class="viewer-zoom" id="viewer-zoom-value">100%</span>
    <button type="button" id="viewer-zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
    <button type="button" id="viewer-zoom-reset" title="Reset zoom">Reset</button>
    <button type="button" class="viewer-print" id="viewer-print">Print</button>
  </div>
  <script>
    (function () {
      var MIN = 0.5, MAX = 2, STEP = 0.1, zoom = 1;
      var invoice = document.querySelector(".invoice");
      var value = document.getElementById("viewer-zoom-value");
      var out = document.getElementById("viewer-zoom-out");
      var into = document.getElementById("viewer-zoom-in");
      var reset = document.getElementById("viewer-zoom-reset");
      function apply(next) {
        zoom = Math.min(Math.max(Math.round(next * 10) / 10, MIN), MAX);
        if (invoice) invoice.style.zoom = zoom;
        value.textContent = Math.round(zoom * 100) + "%";
        out.disabled = zoom <= MIN;
        into.disabled = zoom >= MAX;
        reset.disabled = zoom === 1;
      }
      out.addEventListener("click", function () { apply(zoom - STEP); });
      into.addEventListener("click", function () { apply(zoom + STEP); });
      reset.addEventListener("click", function () { apply(1); });
      document.getElementById("viewer-print").addEventListener("click", function () { window.print(); });
      apply(1);
    })();
  </script>`;
  return html.includes("</body>")
    ? html.replace("</body>", `${toolbar}\n</body>`)
    : html + toolbar;
}
