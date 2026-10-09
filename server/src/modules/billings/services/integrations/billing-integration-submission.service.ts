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
import { IsNull } from "typeorm";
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
    private readonly companies: CompaniesService,
    private readonly platformCompany: PlatformCompanyService,
  ) {}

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
        // No PRA e-invoicing API is wired yet (old Payback only filed FBR).
        return this.skipped("PRA submission is not available yet");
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
    const salesTaxRate = toNumber(billing.taxRate);
    // FED payable takes the place of sales tax when set above zero.
    const usesFed = toNumber(billing.fedPayable) > 0;
    const appliedTaxRate = usesFed
      ? toNumber(billing.fedPayable)
      : salesTaxRate;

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

        // Every rate is a percentage of this item's value.
        const pct = (percent: number) =>
          Number(((value * percent) / 100).toFixed(2));

        // FED payable replaces sales tax when it is set: the amount moves to
        // `fedPayable` and `salesTaxApplicable` goes to zero, but `rate` still
        // reports the sales tax rate, which is what FBR expects.
        const appliedTaxAmount = pct(appliedTaxRate);

        return {
          hsCode: billing.hsCode || "0000.0000",
          productDescription: clean(item.description),
          rate: salesTaxRate > 0 ? `${salesTaxRate}%` : "0%",
          uoM: billing.uoM ?? "",
          quantity: toNumber(item.quantity),
          totalValues: value,
          valueSalesExcludingST: value,
          fixedNotifiedValueOrRetailPrice: value,
          salesTaxApplicable: usesFed ? 0 : appliedTaxAmount,
          // Withheld from the applied tax amount, not from the item value.
          salesTaxWithheldAtSource: Number(
            (
              (appliedTaxAmount * toNumber(billing.stWithheldAtSource)) /
              100
            ).toFixed(2),
          ),
          extraTax: String(pct(toNumber(billing.extraTax))),
          furtherTax: pct(toNumber(billing.furtherTax)),
          sroScheduleNo: billing.sroNo ?? "",
          fedPayable: usesFed ? appliedTaxAmount : 0,
          // The discount percentage as the amount it comes to on this item.
          discount: pct(toNumber(billing.discount)),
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
