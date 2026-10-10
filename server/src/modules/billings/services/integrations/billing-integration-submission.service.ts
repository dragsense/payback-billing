import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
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
import { BillingIntegrationStatusEntity } from "../../../business-integrations/entities";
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

/** A submission attempt's outcome, before it is recorded. */
type Outcome = {
  status: EIntegrationSubmissionStatus;
  message: string;
  invoices?: string[];
  metadata?: Record<string, unknown>;
};

/** Invoice dates are filed in Pakistan time — both authorities are Pakistani. */
const FILING_TIMEZONE = "Asia/Karachi";

const clean = (value: string | null | undefined) =>
  (value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Sends a billing to a tax authority (FBR / PRA) through the seller's own
 * integration — the business's, or the platform's from env for a billing with
 * no tenant. Every attempt is recorded in `billing_integration_statuses` and
 * the billing history.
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

  /** The authorities' endpoints — sandbox unless the environment says otherwise. */
  private get endpoints(): TaxAuthoritiesConfig {
    return this.config.getOrThrow<TaxAuthoritiesConfig>("taxAuthorities");
  }

  async send(
    billingId: string,
    type: EIntegrationType,
  ): Promise<TSendBillingIntegrationResponse> {
    const billing = await this.requireBilling(billingId);
    const filing = await this.businessIntegrations.findFiling(
      billing.tenantId,
      type,
    );
    const token = filing?.token;
    if (!filing || !token) {
      throw new BadRequestException(
        `${type} integration is not configured for this seller`,
      );
    }

    const existing = await this.entityService
      .getRepository(BillingIntegrationStatusEntity)
      .findOne({ where: { billingId, type, deletedAt: IsNull() } });
    if (existing?.status === EIntegrationSubmissionStatus.SUBMITTED) {
      throw new ConflictException(`This billing was already sent to ${type}`);
    }

    const outcome = await this.submit(type, billing, filing, token).catch(
      (error: unknown): Outcome => ({
        status: EIntegrationSubmissionStatus.FAILED,
        message: `${type} submission failed: ${error instanceof Error ? error.message : String(error)}`,
      }),
    );

    await this.record(billing, type, outcome, existing);
    return { message: outcome.message, status: outcome.status };
  }

  private async requireBilling(id: string): Promise<BillingWithItems> {
    const billing = await this.billings.getWithDetails(id);
    if (!billing) throw new NotFoundException("Billing not found");
    return billing;
  }

  private async submit(
    type: EIntegrationType,
    billing: BillingWithItems,
    filing: IntegrationFiling,
    token: string,
  ): Promise<Outcome> {
    // Verification — shared by every authority.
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

    switch (type) {
      case EIntegrationType.FBR:
        return this.submitToFbr(billing, items, seller, buyer, token);
      case EIntegrationType.PRA:
        return this.submitToPra(billing, items, token, filing.posId);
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

  /**
   * FBR Digital Invoicing — the invoice is validated first outside production
   * (as Payback did), then posted; FBR answers with one invoice number per item.
   */
  private async submitToFbr(
    billing: BillingWithItems,
    items: BillingLineItemEntity[],
    seller: Party,
    buyer: Party,
    token: string,
  ): Promise<Outcome> {
    const needsConversion =
      billing.billingCurrency !== ESubscriptionBillingCurrency.PKR;
    const rate = toNumber(billing.conversionRate);
    if (needsConversion && !rate) {
      return this.failed(
        `FBR amounts must be in PKR — set a conversion rate for ${billing.billingCurrency}`,
      );
    }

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
          value: needsConversion ? Number((original * rate).toFixed(2)) : original,
        };
      }),
    });

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // Sandbox pre-check outside production, as Payback did.
    if (process.env.NODE_ENV !== "production") {
      const check = await fetch(this.endpoints.fbr.validateApi, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      if (!check.ok) {
        return this.failed(`FBR validation failed: ${await check.text()}`, {
          request: payload,
        });
      }
    }

    const response = await fetch(this.endpoints.fbr.postApi, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const text = await response.text();

    if (!response.ok) {
      return this.failed(`FBR API error ${response.status}: ${text}`, {
        request: payload,
        response: text,
      });
    }
    const result = parseFbrResponse(text);
    if (!result.ok) {
      return this.failed(
        `FBR rejected the invoice: ${JSON.stringify(result.validation)}`,
        { request: payload, response: result.validation },
      );
    }

    const invoices = result.invoiceNumbers;
    return {
      status: EIntegrationSubmissionStatus.SUBMITTED,
      message: `Sent to FBR${invoices.length ? ` (${invoices.join(", ")})` : ""}`,
      invoices,
      metadata: { invoices },
    };
  }

  /**
   * PRA invoice monitoring — one POST of the whole invoice with the POS's
   * bearer token; PRA answers with the fiscal invoice number to print.
   */
  private async submitToPra(
    billing: BillingWithItems,
    items: BillingLineItemEntity[],
    token: string,
    posId: string | null,
  ): Promise<Outcome> {
    const pos = Number(clean(posId));
    if (!clean(posId) || !Number.isSafeInteger(pos) || pos <= 0) {
      return this.failed("PRA integration has no POS ID");
    }

    const needsConversion =
      billing.billingCurrency !== ESubscriptionBillingCurrency.PKR;
    const rate = toNumber(billing.conversionRate);
    if (needsConversion && !rate) {
      return this.failed(
        `PRA amounts must be in PKR — set a conversion rate for ${billing.billingCurrency}`,
      );
    }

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
          value: needsConversion ? original * rate : original,
        };
      }),
    });

    const response = await fetch(this.endpoints.pra.postApi, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await response.text();

    if (!response.ok) {
      return this.failed(`PRA API error ${response.status}: ${text}`, {
        request: payload,
        response: text,
      });
    }
    const result = parsePraResponse(text);
    if (!result.ok || !result.invoiceNumber) {
      return this.failed(
        `PRA rejected the invoice: ${result.message ?? text}`,
        { request: payload, response: text },
      );
    }

    const invoices = [result.invoiceNumber];
    return {
      status: EIntegrationSubmissionStatus.SUBMITTED,
      message: `Sent to PRA (${result.invoiceNumber})`,
      invoices,
      metadata: { invoices },
    };
  }

  /** Upsert the per-type status row and append to the billing history. */
  private async record(
    billing: BillingEntity,
    type: EIntegrationType,
    outcome: Outcome,
    existing: BillingIntegrationStatusEntity | null,
  ): Promise<void> {
    const repo = this.entityService.getRepository(BillingIntegrationStatusEntity);
    const submitted = outcome.status === EIntegrationSubmissionStatus.SUBMITTED;
    await repo.save({
      ...(existing ?? {}),
      billingId: billing.id,
      type,
      tenantId: billing.tenantId,
      status: outcome.status,
      submittedAt: submitted ? new Date() : (existing?.submittedAt ?? null),
      invoices: outcome.invoices ?? existing?.invoices ?? null,
    });
    await this.history.append({
      billingId: billing.id,
      status: billing.status,
      source: `${type}_${outcome.status}`,
      message: outcome.message,
      metadata: outcome.metadata,
    });
    if (!submitted) this.logger.warn(`${billing.id}: ${outcome.message}`);
  }

  private failed(message: string, metadata?: Record<string, unknown>): Outcome {
    return { status: EIntegrationSubmissionStatus.FAILED, message, metadata };
  }

  private skipped(message: string): Outcome {
    return { status: EIntegrationSubmissionStatus.SKIPPED, message };
  }
}
