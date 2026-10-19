import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  EBillingHistoryAction,
  EIntegrationEnvironment,
  EIntegrationSendAction,
  EIntegrationSubmissionStatus,
  EIntegrationType,
  ESubscriptionBillingCurrency,
  type TSendBillingIntegrationResponse,
} from "@payback-billing/contracts";
import { ConfigService } from "@nestjs/config";
import { IsNull } from "typeorm";
import type { TaxAuthoritiesConfig } from "../../../../config";
import { EntityService } from "../../../../common/database";
import {
  BusinessIntegrationsService,
  type IntegrationFiling,
} from "../../../business-integrations";
import { BillingTaxFilingEntity } from "../../../business-integrations/entities";
import { BillingsService } from "../../billings.service";
import type { BillingEntity, BillingLineItemEntity } from "../../entities";
import { BillingHistoryService } from "../billing-history.service";
import { SaleTypeEntity } from "../../../lookups/entities";
import { buildFbrInvoice, parseFbrResponse } from "./fbr-invoice";
import {
  buildPraInvoice,
  parsePraResponse,
  praPctCode,
} from "./pra-invoice";

type BillingWithItems = BillingEntity & { lineItems: BillingLineItemEntity[] };

type Party = {
  ntn: string;
  businessName: string;
  province: string;
  address: string;
  isRegistered: boolean;
};

/** What a filing's amounts are converted with — billing currency → `currency`. */
type Conversion = {
  currency: ESubscriptionBillingCurrency;
  /** Null when the billing is already in `currency`. */
  rate: number | null;
};

/** One authority's request, and how to read its answers to it. */
type Prepared = {
  payload: unknown;
  /** Accepted or not, the numbers issued, and the authority's reason if not. */
  parse: (text: string) => { ok: boolean; invoices: string[]; reason: unknown };
};

/** Which account a submission goes to, with that account's token. */
type Account = {
  environment: EIntegrationEnvironment;
  token: string;
};

/** A submission attempt's outcome, before it is recorded. */
type Outcome = {
  status: EIntegrationSubmissionStatus;
  message: string;
  invoices?: string[];
  metadata?: Record<string, unknown>;
  /** The authority's check accepted the invoice. */
  verified?: boolean;
};

/** Invoice dates are filed in Pakistan time — both authorities are Pakistani. */
const FILING_TIMEZONE = "Asia/Karachi";

/** The history action each filing outcome records. */
const TAX_ACTIONS: Record<EIntegrationSubmissionStatus, EBillingHistoryAction> = {
  [EIntegrationSubmissionStatus.SUBMITTED]: EBillingHistoryAction.TAX_SUBMITTED,
  [EIntegrationSubmissionStatus.FAILED]: EBillingHistoryAction.TAX_FAILED,
  [EIntegrationSubmissionStatus.SKIPPED]: EBillingHistoryAction.TAX_SKIPPED,
};

const clean = (value: string | null | undefined) =>
  (value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const reasonText = (reason: unknown) =>
  typeof reason === "string" ? reason : JSON.stringify(reason);
const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Sends a billing to a tax authority (FBR / PRA) through the seller's own
 * integration — to the authority's sandbox account or its live one, each with its
 * own token. Every attempt is recorded on the billing's `billing_tax_filings`
 * row for that account (a sandbox row never marks the billing filed) and in the
 * billing history.
 *
 * Amounts go in the authority's own currency, at the rate saved on that row —
 * set when the billing was created, or replaced when the user sends it. A rate
 * is never fetched live here.
 */
@Injectable()
export class BillingIntegrationSubmissionService {
  private readonly logger = new Logger(BillingIntegrationSubmissionService.name);

  constructor(
    private readonly entityService: EntityService,
    private readonly billings: BillingsService,
    private readonly history: BillingHistoryService,
    private readonly businessIntegrations: BusinessIntegrationsService,
    private readonly config: ConfigService,
  ) {}

  /** Every authority's endpoints, keyed by its type. */
  private get endpoints(): TaxAuthoritiesConfig {
    return this.config.getOrThrow<TaxAuthoritiesConfig>("taxAuthorities");
  }

  async send(
    billingId: string,
    type: EIntegrationType,
    environment: EIntegrationEnvironment,
    /** `VERIFY` only has the authority check the invoice; nothing is filed. */
    action: EIntegrationSendAction,
    /** Replaces the saved rate; omitted, the saved one is used. */
    conversionRate?: number,
  ): Promise<TSendBillingIntegrationResponse> {
    const isSandbox = environment === EIntegrationEnvironment.SANDBOX;
    const isVerify = action === EIntegrationSendAction.VERIFY;
    const authority = this.endpoints.authorities[type];
    if (isVerify && !isSandbox) {
      throw new BadRequestException(
        `Verify only is available on the ${type} sandbox — production always submits`,
      );
    }
    if (isVerify && !authority.validateApi) {
      throw new BadRequestException(
        `There is no verification action available for ${type}`,
      );
    }
    // Filing for real is only possible from a production server.
    if (!isSandbox && !this.endpoints.productionAllowed) {
      throw new BadRequestException(
        `${type} production submissions are only allowed on the production server — send to the ${type} sandbox instead`,
      );
    }
    // The URLs this send needs come from the env; a missing one is a config
    // error, raised here rather than at startup. Verify needs the validate
    // URL; submit needs only the post URL — without a validate URL it skips
    // the check, as for an authority that has none.
    const missing = [
      isVerify ? authority.validateApi : authority.postApi[environment],
    ].find((endpoint) => endpoint && !endpoint.url);
    if (missing) {
      throw new BadRequestException(
        `${type} is not configured on this server: ${missing.env} is not set`,
      );
    }
    const billing = await this.requireBilling(billingId);
    const filing = await this.businessIntegrations.findFiling(
      billing.tenantId,
      type,
      environment,
    );
    const token = filing?.token;
    if (!filing || !token) {
      throw new BadRequestException(
        `${type} ${environment.toLowerCase()} token is not set for this seller`,
      );
    }

    const rows = await this.entityService
      .getRepository(BillingTaxFilingEntity)
      .find({ where: { billingId, type, deletedAt: IsNull() } });
    const existing = rows.find((row) => row.environment === environment) ?? null;
    const live = rows.find(
      (row) => row.environment === EIntegrationEnvironment.PRODUCTION,
    );
    // Once filed for real, the sandbox has nothing left to try for this authority.
    if (isSandbox && live?.status === EIntegrationSubmissionStatus.SUBMITTED) {
      throw new ConflictException(
        `This billing is already filed with ${type} in production — it can no longer be sent to the ${type} sandbox`,
      );
    }
    // Only a live filing is final.
    if (!isSandbox && existing?.status === EIntegrationSubmissionStatus.SUBMITTED) {
      throw new ConflictException(`This billing was already sent to ${type}`);
    }
    // The sandbox takes the same invoice once: submitted and still verified
    // means nothing changed since. An edit resets `verified`, so it can be
    // sent again; a verify alone never blocks the submit that follows it.
    if (
      isSandbox &&
      !isVerify &&
      existing?.status === EIntegrationSubmissionStatus.SUBMITTED &&
      existing.verified
    ) {
      throw new ConflictException(
        `This billing was already sent to the ${type} sandbox — change its line items or taxes to send it again`,
      );
    }

    const converts = billing.billingCurrency !== filing.currency;
    // Each account uses its own rate — the one sent now, or the one saved on
    // its own row. Never borrowed from the other account; none is an error.
    const rate = converts
      ? conversionRate || toNumber(existing?.conversionRate)
      : null;
    if (converts && !rate) {
      throw new BadRequestException(
        `Enter the ${billing.billingCurrency} → ${filing.currency} conversion rate for ${type}`,
      );
    }
    const conversion: Conversion = { currency: filing.currency, rate };

    const outcome = await this.file(
      type,
      billing,
      filing,
      { environment, token },
      conversion,
      isVerify,
    ).catch(
      (error: unknown): Outcome => ({
        status: EIntegrationSubmissionStatus.FAILED,
        message: `${type} ${isVerify ? "verification" : "submission"} failed: ${error instanceof Error ? error.message : String(error)}`,
      }),
    );

    await this.record(billing, type, environment, outcome, existing, conversion, isVerify);
    return {
      message: outcome.message,
      // A verify leaves the filing's status as it was.
      status: isVerify ? (existing?.status ?? null) : outcome.status,
      verified: outcome.verified ?? false,
    };
  }

  private async requireBilling(id: string): Promise<BillingWithItems> {
    const billing = await this.billings.getWithDetails(id);
    if (!billing) throw new NotFoundException("Billing not found");
    return billing;
  }

  /**
   * Checks the invoice (where the authority offers a check, always on its
   * sandbox validate URL) and, unless only verifying, posts it to the chosen
   * account. Everything authority-specific comes from `prepare` and the
   * authority's config.
   */
  private async file(
    type: EIntegrationType,
    billing: BillingWithItems,
    filing: IntegrationFiling,
    account: Account,
    conversion: Conversion,
    verifyOnly: boolean,
  ): Promise<Outcome> {
    // Checks shared by every authority.
    const sellerInfo = filing.company;
    if (!sellerInfo) {
      return this.failed(`${type} integration has no company information`);
    }
    const seller: Party = {
      ntn: clean(sellerInfo.ntn),
      businessName: clean(sellerInfo.companyName),
      province: clean(sellerInfo.companyProvince),
      address:
        clean(sellerInfo.companyAddress || sellerInfo.companyCountry) ||
        "Unknown",
      isRegistered: sellerInfo.isRegistered,
    };
    if (!seller.isRegistered) {
      return this.failed(`${type} seller must be registered`);
    }
    const missing = [
      !seller.ntn && "NTN",
      !seller.province && "province",
      !seller.businessName && "business name",
    ].filter(Boolean);
    if (missing.length) {
      return this.failed(
        `${type} integration is missing seller ${missing.join(", ")}`,
      );
    }

    // Lines only say in or out — this submission's authority is `type`.
    const items = billing.lineItems.filter((item) => item.isTaxable);
    if (!items.length) {
      return this.skipped("No line items are marked taxable");
    }

    const buyer = this.buyer(billing);
    if (!buyer) {
      return this.failed("This billing names no company");
    }

    const prepared = await this.prepare(
      type,
      billing,
      items,
      seller,
      buyer,
      filing,
      conversion,
    );
    if ("status" in prepared) return prepared;

    const authority = this.endpoints.authorities[type];
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${account.token}`,
    };
    const body = JSON.stringify(prepared.payload);

    // `send` has already refused a send whose URLs are not configured. No
    // validate URL (none offered, or none set) means no check before posting.
    const validateUrl = authority.validateApi?.url;
    const postUrl = authority.postApi[account.environment].url;

    let verified = false;
    if (validateUrl) {
      const check = await fetch(validateUrl, {
        method: "POST",
        headers,
        body,
      });
      const text = await check.text();
      const result = check.ok ? prepared.parse(text) : null;
      if (!result?.ok) {
        return this.failed(
          `${type} verification failed: ${result ? reasonText(result.reason) : `${check.status} ${text}`}`,
          { request: prepared.payload, response: result?.reason ?? text },
        );
      }
      verified = true;
    }
    if (verifyOnly) {
      return {
        // Unused for a verify — the filing keeps its status.
        status: EIntegrationSubmissionStatus.SKIPPED,
        verified,
        message: `${type} verified the invoice`,
      };
    }

    if (!postUrl) {
      return this.failed(
        `${type} is not configured on this server: ${authority.postApi[account.environment].env} is not set`,
      );
    }
    const response = await fetch(postUrl, {
      method: "POST",
      headers,
      body,
    });
    const text = await response.text();
    if (!response.ok) {
      return {
        ...this.failed(`${type} API error ${response.status}: ${text}`, {
          request: prepared.payload,
          response: text,
        }),
        verified,
      };
    }
    const result = prepared.parse(text);
    if (!result.ok) {
      return {
        ...this.failed(
          `${type} rejected the invoice: ${reasonText(result.reason)}`,
          { request: prepared.payload, response: result.reason },
        ),
        verified,
      };
    }

    const invoices = result.invoices;
    return {
      status: EIntegrationSubmissionStatus.SUBMITTED,
      // Accepted and filed — verified too, whether or not the authority
      // offers a separate check.
      verified: true,
      message: `Sent to ${type}${invoices.length ? ` (${invoices.join(", ")})` : ""}`,
      invoices,
      metadata: { invoices },
    };
  }

  /** The authority's own request body, and how to read its answers. */
  private async prepare(
    type: EIntegrationType,
    billing: BillingWithItems,
    items: BillingLineItemEntity[],
    seller: Party,
    buyer: Party,
    filing: IntegrationFiling,
    conversion: Conversion,
  ): Promise<Prepared | Outcome> {
    switch (type) {
      case EIntegrationType.FBR:
        return this.prepareFbr(billing, items, seller, buyer, conversion);
      case EIntegrationType.PRA:
        return this.preparePra(billing, items, filing.posId, conversion);
    }
  }

  /**
   * The buyer is simply the company the invoice names — no lookup and no
   * per-authority guessing, which is what `companyId` on the billing bought us.
   */
  private buyer(billing: BillingEntity): Party | null {
    const profile = billing.company;
    if (!profile) return null;
    const user = billing.company?.user;
    return {
      ntn: profile.ntn || "0000000",
      businessName: clean(
        profile.companyName ||
          `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() ||
          "Unknown",
      ),
      province: clean(profile.companyProvince || profile.companyCountry) || "Unknown",
      address: clean(profile.companyAddress || profile.companyCountry) || "Unknown",
      isRegistered: profile.isRegistered ?? false,
    };
  }

  /**
   * The FBR scenario a billing is filed under: the serial number its sale type
   * carries in the sale types catalogue — one for a registered buyer, one for
   * an unregistered one. A sale type that is missing, or has no serial, cannot
   * be filed.
   */
  private async fbrScenarioId(
    saleType: string | null,
    buyerRegistered: boolean,
  ): Promise<string> {
    const value = clean(saleType);
    const row = value
      ? await this.entityService
          .getRepository(SaleTypeEntity)
          .findOne({ where: { value, deletedAt: IsNull() } })
      : null;
    const serial = clean(
      buyerRegistered ? row?.registeredSerialNo : row?.unregisteredSerialNo,
    );
    if (!serial) {
      throw new BadRequestException(
        `Sale type "${value}" has no FBR scenario serial`,
      );
    }
    return serial;
  }

  /** FBR Digital Invoicing — FBR answers with one invoice number per item. */
  private async prepareFbr(
    billing: BillingWithItems,
    items: BillingLineItemEntity[],
    seller: Party,
    buyer: Party,
    conversion: Conversion,
  ): Promise<Prepared> {
    const rate = conversion.rate;
    const payload = buildFbrInvoice({
      invoiceType: billing.type,
      invoiceDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: FILING_TIMEZONE,
      }).format(new Date(billing.issueDate)),
      seller,
      buyer,
      invoiceRefNo: billing.invoiceRef ?? "",
      scenarioId: await this.fbrScenarioId(
        billing.saleType,
        buyer.isRegistered,
      ),
      hsCode: billing.hsCode,
      uoM: billing.uoM,
      saleType: billing.saleType,
      sroNo: billing.sroNo,
      itemNo: billing.itemNo,
      salesTaxRate: toNumber(billing.taxRate),
      fedPayableRate: toNumber(billing.fedPayable),
      extraTaxRate: toNumber(billing.extraTax),
      furtherTaxRate: toNumber(billing.furtherTax),
      withholdingRate: toNumber(billing.stWithheldAtSource),
      discountRate: toNumber(billing.discount),
      items: items.map((item) => {
        const original = toNumber(item.quantity) * toNumber(item.unitPrice);
        return {
          description: clean(item.description),
          quantity: toNumber(item.quantity),
          value: rate ? Number((original * rate).toFixed(2)) : original,
        };
      }),
    });
    return {
      payload,
      parse: (text) => {
        const result = parseFbrResponse(text);
        return {
          ok: result.ok,
          invoices: result.invoiceNumbers,
          reason: result.validation,
        };
      },
    };
  }

  /**
   * PRA invoice monitoring — the whole invoice in one POST with the POS's
   * bearer token; PRA answers with the fiscal invoice number to print.
   */
  private async preparePra(
    billing: BillingWithItems,
    items: BillingLineItemEntity[],
    posId: string | null,
    conversion: Conversion,
  ): Promise<Prepared | Outcome> {
    const pos = Number(clean(posId));
    if (!clean(posId) || !Number.isSafeInteger(pos) || pos <= 0) {
      return this.failed(`${EIntegrationType.PRA} integration has no POS ID`);
    }

    const rate = conversion.rate;
    const profile = billing.company;
    // `yyyy-MM-dd HH:mm:ss` in Pakistan time ("sv-SE" formats exactly so).
    const dateTime = new Intl.DateTimeFormat("sv-SE", {
      timeZone: FILING_TIMEZONE,
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(billing.issueDate));

    const payload = buildPraInvoice({
      posId: pos,
      usin: clean(billing.invoiceRef) || billing.id,
      dateTime,
      type: billing.type,
      buyerName: clean(profile?.companyName) || null,
      buyerPntn: clean(profile?.ntn) || null,
      buyerPhone: clean(profile?.companyPhoneNumber) || null,
      pctCode: praPctCode(billing.hsCode),
      taxRate: toNumber(billing.taxRate),
      furtherTaxRate: toNumber(billing.furtherTax),
      discountRate: toNumber(billing.discount),
      items: items.map((item, index) => {
        const original = toNumber(item.quantity) * toNumber(item.unitPrice);
        return {
          code: item.productId ?? `ITEM-${index + 1}`,
          name: clean(item.description).slice(0, 150),
          quantity: toNumber(item.quantity),
          value: rate ? original * rate : original,
        };
      }),
    });
    return {
      payload,
      parse: (text) => {
        const result = parsePraResponse(text);
        return {
          ok: result.ok && Boolean(result.invoiceNumber),
          invoices: result.invoiceNumber ? [result.invoiceNumber] : [],
          reason: result.message ?? text,
        };
      },
    };
  }

  /**
   * Upsert this account's filing row (with the rate used) and append to the
   * history. A sandbox attempt has its own row, so the live one — what marks a
   * billing filed and what its invoice prints — is never touched by it. A
   * verify only sets `verified`; the filing's status stays as it was.
   */
  private async record(
    billing: BillingEntity,
    type: EIntegrationType,
    environment: EIntegrationEnvironment,
    outcome: Outcome,
    existing: BillingTaxFilingEntity | null,
    conversion: Conversion,
    verifyOnly: boolean,
  ): Promise<void> {
    const repo = this.entityService.getRepository(BillingTaxFilingEntity);
    const isSandbox = environment === EIntegrationEnvironment.SANDBOX;
    const verified = outcome.verified ?? false;
    const submitted =
      !verifyOnly && outcome.status === EIntegrationSubmissionStatus.SUBMITTED;
    await repo.save({
      ...(existing ?? {}),
      billingId: billing.id,
      type,
      environment,
      tenantId: billing.tenantId,
      currency: conversion.currency,
      conversionRate: conversion.rate,
      verified,
      ...(verifyOnly
        ? { status: existing?.status ?? null }
        : {
            status: outcome.status,
            submittedAt: submitted
              ? new Date()
              : (existing?.submittedAt ?? null),
            invoices: outcome.invoices ?? existing?.invoices ?? null,
          }),
    });
    await this.history.append({
      billingId: billing.id,
      action: verifyOnly
        ? verified
          ? EBillingHistoryAction.TAX_VERIFIED
          : EBillingHistoryAction.TAX_VERIFY_FAILED
        : TAX_ACTIONS[outcome.status],
      // Which authority: FBR, PRA.
      source: type,
      message: isSandbox
        ? `[${type} sandbox] ${outcome.message}`
        : outcome.message,
      metadata: { ...outcome.metadata, environment, verifyOnly },
    });
    if (!submitted && !(verifyOnly && verified)) {
      this.logger.warn(`${billing.id}: ${outcome.message}`);
    }
  }

  private failed(message: string, metadata?: Record<string, unknown>): Outcome {
    return { status: EIntegrationSubmissionStatus.FAILED, message, metadata };
  }

  private skipped(message: string): Outcome {
    return { status: EIntegrationSubmissionStatus.SKIPPED, message };
  }
}
