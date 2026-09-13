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
  type ICompanyInformation,
  type TSendBillingIntegrationResponse,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { BaseBusinessService } from "../../../../common/base";
import { EntityService } from "../../../../common/database";
import {
  BillingIntegrationStatusEntity,
  BusinessIntegrationEntity,
} from "../../../business-integrations/entities";
import { BusinessSubscriptionEntity } from "../../../business-subscriptions/entities/business-subscription.entity";
import { CompanyInformationService } from "../../../company-information";
import { BillingsService } from "../../billings.service";
import type { BillingEntity, BillingLineItemEntity } from "../../entities";
import { BillingHistoryService } from "../billing-history.service";
import { fbrScenarioId } from "./fbr-scenarios";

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

const FBR_POST_API =
  process.env.FBR_POST_API ??
  "https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb";
const FBR_VALIDATE_API =
  process.env.FBR_VALIDATE_API ??
  "https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata_sb";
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
    private readonly companyInformation: CompanyInformationService,
  ) {}

  /** Integrations this billing may be sent to, with their current status. */
  async listOptions(billingId: string): Promise<IBillingIntegrationOption[]> {
    const billing = await this.requireBilling(billingId);
    const { allowed, integrations } = await this.sellerContext(billing);
    const statuses = await this.entityService
      .getRepository(BillingIntegrationStatusEntity)
      .find({ where: { billingId, deletedAt: IsNull() } });

    return integrations
      .filter((integration) => allowed.includes(integration.type))
      .map((integration) => {
        const status = statuses.find((row) => row.type === integration.type);
        return {
          type: integration.type,
          companyName: integration.companyName,
          ntn: integration.ntn,
          status: status?.status ?? null,
          submittedAt: status?.submittedAt?.toISOString() ?? null,
          invoices: status?.invoices ?? null,
        };
      });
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

  private async requireBilling(id: string): Promise<BillingWithItems> {
    const billing = await this.billings.getWithDetails(id);
    if (!billing) throw new NotFoundException("Billing not found");
    return billing;
  }

  /**
   * The seller is the business that owns the billing's tenant — its active
   * plan's `integrationTypes` and its enabled integrations.
   */
  private async sellerContext(billing: BillingEntity): Promise<{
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
    const seller: Party = {
      ntn: clean(integration.ntn),
      businessName: clean(integration.companyName),
      province: clean(integration.companyProvince),
      address: clean(integration.companyAddress || integration.companyCountry) || "Unknown",
      isRegistered: integration.isRegistered,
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

    const buyer = await this.buyer(billing, type);
    if (!buyer) {
      return this.failed("Recipient has no company information");
    }

    switch (type) {
      case EIntegrationType.FBR:
        return this.submitToFbr(billing, items, seller, buyer, integration.token);
      case EIntegrationType.PRA:
        // No PRA e-invoicing API is wired yet (old Payback only filed FBR).
        return this.skipped("PRA submission is not available yet");
    }
  }

  /** The recipient's profile for this authority, else their default one. */
  private async buyer(
    billing: BillingEntity,
    type: EIntegrationType,
  ): Promise<Party | null> {
    if (!billing.recipientUserId) return null;
    const profile: ICompanyInformation | null =
      (await this.companyInformation.findByUserId(billing.recipientUserId, type)) ??
      (await this.companyInformation.findByUserId(billing.recipientUserId));
    if (!profile) return null;
    const user = billing.recipientUser;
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

  /** FBR Digital Invoicing — payload and response handling as in Payback. */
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
    const taxRate = toNumber(billing.taxRate);

    const payload = {
      invoiceType: billing.type,
      invoiceDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: FILING_TIMEZONE,
      }).format(new Date(billing.issueDate)),
      sellerNTNCNIC: seller.ntn,
      sellerBusinessName: seller.businessName,
      sellerProvince: seller.province,
      sellerAddress: seller.address,
      buyerNTNCNIC: buyer.ntn,
      buyerBusinessName: buyer.businessName,
      buyerProvince: buyer.province,
      buyerAddress: buyer.address,
      buyerRegistrationType: buyer.isRegistered ? "Registered" : "Unregistered",
      invoiceRefNo: billing.invoiceRef ?? "",
      scenarioId: fbrScenarioId(billing.saleType ?? "", buyer.isRegistered),
      items: items.map((item) => {
        const original = toNumber(item.quantity) * toNumber(item.unitPrice);
        const value = needsConversion
          ? Number((original * rate).toFixed(2))
          : original;
        return {
          hsCode: billing.hsCode || "0000.0000",
          productDescription: clean(item.description),
          rate: `${taxRate}%`,
          uoM: billing.uoM ?? "",
          quantity: toNumber(item.quantity),
          totalValues: value,
          valueSalesExcludingST: value,
          fixedNotifiedValueOrRetailPrice: value,
          salesTaxApplicable: Number(((value * taxRate) / 100).toFixed(2)),
          salesTaxWithheldAtSource: toNumber(billing.stWithheldAtSource),
          extraTax: billing.extraTax ?? "",
          furtherTax: toNumber(billing.furtherTax),
          sroScheduleNo: billing.sroNo ?? "",
          fedPayable: 0,
          discount: 0,
          saleType: billing.saleType ?? "",
          sroItemSerialNo: billing.itemNo ?? "",
        };
      }),
    };

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // Sandbox pre-check outside production, as Payback did.
    if (process.env.NODE_ENV !== "production") {
      const check = await fetch(FBR_VALIDATE_API, {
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

    const response = await fetch(FBR_POST_API, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const text = await response.text();
    let body: {
      validationResponse?: {
        status?: string;
        statusCode?: string;
        invoiceStatuses?: { invoiceNo?: string }[];
      };
    } | null = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      this.logger.warn(`FBR response is not JSON: ${text}`);
    }

    if (!response.ok) {
      return this.failed(`FBR API error ${response.status}: ${text}`, {
        request: payload,
        response: text,
      });
    }
    const validation = body?.validationResponse;
    if (validation?.status === "Invalid" || validation?.statusCode !== "00") {
      return this.failed(`FBR rejected the invoice: ${JSON.stringify(validation)}`, {
        request: payload,
        response: body,
      });
    }

    const invoices = (validation?.invoiceStatuses ?? [])
      .map((row) => row.invoiceNo)
      .filter((no): no is string => Boolean(no));
    return {
      status: EIntegrationSubmissionStatus.SUBMITTED,
      message: `Sent to FBR${invoices.length ? ` (${invoices.join(", ")})` : ""}`,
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
