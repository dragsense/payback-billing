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
  type IBillingIntegrationOption,
  type TSendBillingIntegrationResponse,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { ConfigService } from "@nestjs/config";
import { IsNull } from "typeorm";
import type { TaxAuthoritiesConfig } from "../../../../config";
import { BaseBusinessService } from "../../../../common/base";
import { RequestContext } from "../../../../common/context";
import { EntityService } from "../../../../common/database";
import {
  BillingIntegrationStatusEntity,
  BusinessIntegrationEntity,
} from "../../../business-integrations/entities";
import { BusinessSubscriptionEntity } from "../../../business-subscriptions/entities/business-subscription.entity";
import {
  CompaniesService,
  type CompanyEntity,
  PlatformCompanyService,
} from "../../../companies";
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
 * Sends a billing to a tax authority (FBR / PRA) through the business's own
 * integration. The type must be on the business's active plan and the
 * business must have that integration enabled; every attempt is recorded in
 * `billing_integration_statuses` and the billing history.
 */
@Injectable()
export class BillingIntegrationSubmissionService {
  private readonly logger = new Logger(BillingIntegrationSubmissionService.name);

  constructor(
    private readonly entityService: EntityService,
    private readonly billings: BillingsService,
    private readonly history: BillingHistoryService,
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly platformCompany: PlatformCompanyService,
    private readonly config: ConfigService,
  ) {}

  /** The authorities' endpoints — sandbox unless the environment says otherwise. */
  private get endpoints(): TaxAuthoritiesConfig {
    return this.config.getOrThrow<TaxAuthoritiesConfig>("taxAuthorities");
  }

  /**
   * Integrations the current business can file a new billing with — the same
   * list as {@link listOptions}, before any billing exists.
   */
  async listEnabled(): Promise<IBillingIntegrationOption[]> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    if (!tenantId) return [];
    const { allowed, integrations } = await this.sellerContext({ tenantId });

    return Promise.all(
      integrations
        .filter((integration) => allowed.includes(integration.type))
        .map(async (integration) => {
          const info = await this.sellerCompany({ tenantId }, integration);
          return {
            type: integration.type,
            companyName: info?.companyName ?? null,
            ntn: info?.ntn ?? null,
            status: null,
            submittedAt: null,
            invoices: null,
          };
        }),
    );
  }

  /** Rejects a "file with" choice the current business cannot use. */
  async assertEnabled(type: EIntegrationType): Promise<void> {
    const enabled = await this.listEnabled();
    if (!enabled.some((option) => option.type === type)) {
      throw new BadRequestException(
        `${type} is not enabled for this business`,
      );
    }
  }

  /** Integrations this billing may be sent to, with their current status. */
  async listOptions(billingId: string): Promise<IBillingIntegrationOption[]> {
    const billing = await this.requireBilling(billingId);
    const { allowed, integrations } = await this.sellerContext(billing);
    const statuses = await this.entityService
      .getRepository(BillingIntegrationStatusEntity)
      .find({ where: { billingId, deletedAt: IsNull() } });

    return Promise.all(
      integrations
        .filter((integration) => allowed.includes(integration.type))
        .map(async (integration) => {
          const status = statuses.find((row) => row.type === integration.type);
          // The integration's own seller profile — its company row, falling
          // back to the business's default company.
          const info = await this.sellerCompany(billing, integration);
          return {
            type: integration.type,
            companyName: info?.companyName ?? null,
            ntn: info?.ntn ?? null,
            status: status?.status ?? null,
            submittedAt: status?.submittedAt?.toISOString() ?? null,
            invoices: status?.invoices ?? null,
          };
        }),
    );
  }

  async send(
    billingId: string,
    type: EIntegrationType,
  ): Promise<TSendBillingIntegrationResponse> {
    const billing = await this.requireBilling(billingId);
    const { allowed, integrations } = await this.sellerContext(billing);

    // Validation — plan allows it, the business has it enabled.
    if (!allowed.includes(type)) {
      throw new BadRequestException(
        `The business's active subscription does not include ${type}`,
      );
    }
    const integration = integrations.find((row) => row.type === type);
    if (!integration) {
      throw new BadRequestException(
        `The business has no enabled ${type} integration`,
      );
    }

    const existing = await this.entityService
      .getRepository(BillingIntegrationStatusEntity)
      .findOne({ where: { billingId, type, deletedAt: IsNull() } });
    if (existing?.status === EIntegrationSubmissionStatus.SUBMITTED) {
      throw new ConflictException(`This billing was already sent to ${type}`);
    }

    // Token is `select: false` on the entity — read it only here.
    const withToken = await this.entityService
      .getRepository(BusinessIntegrationEntity)
      .createQueryBuilder("integration")
      .addSelect("integration.token")
      .where("integration.id = :id", { id: integration.id })
      .getOne();

    const outcome = await this.submit(
      type,
      billing,
      withToken ?? integration,
    ).catch(
      (error: unknown): Outcome => ({
        status: EIntegrationSubmissionStatus.FAILED,
        message: `${type} submission failed: ${error instanceof Error ? error.message : String(error)}`,
      }),
    );

    await this.record(billing, type, outcome, existing);
    return { message: outcome.message, status: outcome.status };
  }

  /**
   * Submit a billing to the authority its buyer is registered with.
   *
   * Which authority is not a property of the seller but of the **taxpayer being
   * invoiced**: a buyer registered with PRA must have their invoice filed with
   * PRA, not with every authority the seller happens to hold a token for. So the
   * target is the buyer company's `integrationType`, narrowed to what the
   * seller's plan allows and has switched on.
   *
   * A buyer with no authority set is not registered anywhere and nothing is
   * filed — that is the common case, and it is not an error.
   *
   * Used by the create, import and subscription paths, so it never throws: a tax
   * submission failing must not roll back the billing that was just raised. Each
   * attempt is recorded against the billing either way, which is what the
   * integrations panel reads.
   */
  async sendToTaxpayerAuthority(billingId: string): Promise<{
    submitted: EIntegrationType[];
    skipped: string[];
  }> {
    const submitted: EIntegrationType[] = [];
    const skipped: string[] = [];

    const targets = await this.taxpayerTargets(billingId).catch(
      (error: unknown) => {
        skipped.push(
          `Could not resolve the tax authority: ${error instanceof Error ? error.message : String(error)}`,
        );
        return [] as EIntegrationType[];
      },
    );

    for (const type of targets) {
      await this.send(billingId, type)
        .then(() => {
          submitted.push(type);
        })
        .catch((error: unknown) => {
          const reason = error instanceof Error ? error.message : String(error);
          skipped.push(`${type}: ${reason}`);
          this.logger.warn(
            `Automatic ${type} submission skipped for billing ${billingId}: ${reason}`,
          );
        });
    }

    return { submitted, skipped };
  }

  /**
   * The authorities a billing should be filed with: what the buyer is registered
   * with, intersected with what the seller's plan permits and has enabled.
   */
  private async taxpayerTargets(
    billingId: string,
  ): Promise<EIntegrationType[]> {
    const billing = await this.requireBilling(billingId);
    const buyerAuthority = billing.company?.integrationType ?? null;
    if (!buyerAuthority) return [];

    const { allowed, integrations } = await this.sellerContext(billing);
    const enabled = integrations.some((row) => row.type === buyerAuthority);

    return allowed.includes(buyerAuthority) && enabled ? [buyerAuthority] : [];
  }

  private async requireBilling(id: string): Promise<BillingWithItems> {
    const billing = await this.billings.getWithDetails(id);
    if (!billing) throw new NotFoundException("Billing not found");
    return billing;
  }

  /**
   * The seller identity filed with the authority. A billing with no tenant was
   * issued by the platform itself, so its seller is the platform company from
   * env; otherwise it is the integration's own company, falling back to the
   * business's.
   */
  private async sellerCompany(
    billing: Pick<BillingEntity, "tenantId">,
    integration: BusinessIntegrationEntity,
  ): Promise<
    | Pick<
        CompanyEntity,
        | "companyName"
        | "ntn"
        | "companyProvince"
        | "companyAddress"
        | "companyCountry"
        | "isRegistered"
      >
    | null
  > {
    if (!billing.tenantId) return this.platformCompany.get();
    return this.companies.findForIntegration(
      integration.businessId,
      integration.companyId,
    );
  }

  /**
   * The seller is the business that owns the billing's tenant — its active
   * plan's `integrationTypes` and its enabled integrations.
   */
  private async sellerContext(
    billing: Pick<BillingEntity, "tenantId">,
  ): Promise<{
    allowed: EIntegrationType[];
    integrations: BusinessIntegrationEntity[];
  }> {
    const business = billing.tenantId
      ? await this.businesses.findByTenantId(billing.tenantId)
      : null;
    if (!business) {
      throw new BadRequestException(
        "Only a business's billings can be sent to a tax authority",
      );
    }

    const active = await this.entityService
      .getRepository(BusinessSubscriptionEntity)
      .findOne({
        where: {
          businessId: business.id,
          status: ESubscriptionAssignmentStatus.ACTIVE,
          deletedAt: IsNull(),
        },
        relations: ["subscription"],
      });
    const integrations = await this.entityService
      .getRepository(BusinessIntegrationEntity)
      .find({
        where: { businessId: business.id, isEnabled: true, deletedAt: IsNull() },
      });

    return {
      allowed: active?.subscription?.integrationTypes ?? [],
      integrations,
    };
  }

  private async submit(
    type: EIntegrationType,
    billing: BillingWithItems,
    integration: BusinessIntegrationEntity,
  ): Promise<Outcome> {
    // Verification — shared by every authority.
    if (!integration.token) {
      return this.skipped(`${type} integration has no API token`);
    }
    // The seller's profile for this authority: the integration's own company,
    // else the business's default one. A business may be registered separately
    // with FBR and PRA, which is exactly what the per-integration row is for.
    const sellerInfo = await this.sellerCompany(billing, integration);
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
        return this.submitToFbr(billing, items, seller, buyer, integration.token);
      case EIntegrationType.PRA:
        return this.submitToPra(
          billing,
          items,
          integration.token,
          integration.posId,
        );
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
   * an unregistered one. The business's own row wins over a shared one. A sale
   * type with no serial falls back to the standard-rate scenario, as Payback
   * did.
   */
  private async fbrScenarioId(
    billing: Pick<BillingEntity, "saleType" | "tenantId">,
    buyerRegistered: boolean,
  ): Promise<string> {
    const fallback = buyerRegistered ? "SN001" : "SN002";
    const value = clean(billing.saleType);
    if (!value) return fallback;

    const rows = await this.entityService.getRepository(SaleTypeEntity).find({
      where: [
        ...(billing.tenantId
          ? [{ value, tenantId: billing.tenantId, deletedAt: IsNull() }]
          : []),
        { value, tenantId: IsNull(), deletedAt: IsNull() },
      ],
    });
    const row =
      rows.find((candidate) => candidate.tenantId === billing.tenantId) ??
      rows[0];
    const serial = clean(
      buyerRegistered ? row?.registeredSerialNo : row?.unregisteredSerialNo,
    );
    if (!serial) {
      this.logger.warn(
        `Sale type "${value}" has no FBR scenario serial — filing as ${fallback}`,
      );
    }
    return serial || fallback;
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
      scenarioId: await this.fbrScenarioId(billing, buyer.isRegistered),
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
