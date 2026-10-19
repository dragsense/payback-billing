import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  ECompanyType,
  EIntegrationEnvironment,
  EIntegrationType,
  EResource,
  EUserLevels,
  type IBillingIntegrationOption,
  type IBusinessIntegration,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessIntegrationListQuery,
  type TCreateBusinessIntegrationInput,
  type TCreateBusinessIntegrationResponse,
  type TSetBusinessIntegrationTokenData,
  type TUpdateBusinessIntegrationInput,
  ESubscriptionAssignmentStatus,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import { ConfigService } from "@nestjs/config";
import { IsNull } from "typeorm";
import type { TaxAuthoritiesConfig } from "../../config";
import { ActivityLogRegistry } from "../../common/activity-logs";
import {
  BaseBusinessService,
  PermissionsService,
} from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities/business-subscription.entity";
import {
  CompaniesService,
  type CompanyEntity,
} from "../companies";
import { BusinessIntegrationEntity } from "./entities";

/** What a billing is filed with: the seller's credentials and tax profile. */
export type IntegrationFiling = {
  /**
   * The token of the account being filed with (sandbox or live) — the submission
   * refuses to file without one.
   */
  token: string | null;
  /** The currency amounts are filed in. */
  currency: ESubscriptionBillingCurrency;
  /** PRA's POS registration number. Unused by FBR. */
  posId: string | null;
  company: Pick<
    CompanyEntity,
    | "companyName"
    | "ntn"
    | "companyProvince"
    | "companyAddress"
    | "companyCountry"
    | "isRegistered"
  > | null;
};

export const BUSINESS_INTEGRATION_QUERY: EntityQueryConfig = {
  alias: "businessIntegration",
  searchable: [],
  sortable: ["createdAt", "updatedAt", "type", "isEnabled"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessId: { type: "eq", column: "businessId" },
    type: { type: "eq", column: "type" },
  },
  // A business owner reaches only the integrations of businesses they own.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."businessId" IN (SELECT "id" FROM "businesses" WHERE "userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

@Injectable()
export class BusinessIntegrationsService implements OnModuleInit {
  private readonly logger = new Logger(BusinessIntegrationsService.name);
  private readonly entity: IBoundEntityService<BusinessIntegrationEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly config: ConfigService,
  ) {
    this.entity = this.entityService.bind(
      BusinessIntegrationEntity,
      BUSINESS_INTEGRATION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BUSINESS_INTEGRATIONS);
    ActivityLogRegistry.register({
      module: "business-integrations",
      endpoints: ["/api/business-integrations"],
      methods: ["POST", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "business-integrations",
      events: { endpoint: "/api/business-integrations" },
    });
  }

  async list(
    query: TBusinessIntegrationListQuery,
  ): Promise<IPaginatedResponse<IBusinessIntegration>> {
    const page = await this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["business", "company"],
      },
    );
    return { ...page, data: await this.withTokenFlags(page.data) };
  }

  /**
   * Whether each row has its tokens saved. The tokens are `select: false`, so
   * they are only tested for presence here — never returned.
   */
  private async withTokenFlags<T extends { id: string }>(
    rows: T[],
  ): Promise<(T & { hasToken: boolean; hasTestToken: boolean })[]> {
    if (!rows.length) return [];
    const flags: { id: string; hasToken: boolean; hasTestToken: boolean }[] =
      await this.entity
        .getRepository()
        .createQueryBuilder("integration")
        .select("integration.id", "id")
        .addSelect("integration.token IS NOT NULL", "hasToken")
        .addSelect('integration."testToken" IS NOT NULL', "hasTestToken")
        .where("integration.id IN (:...ids)", { ids: rows.map((row) => row.id) })
        .withDeleted()
        .getRawMany();
    return rows.map((row) => {
      const flag = flags.find((f) => f.id === row.id);
      return {
        ...row,
        hasToken: Boolean(flag?.hasToken),
        hasTestToken: Boolean(flag?.hasTestToken),
      };
    });
  }

  /**
   * Enabled integration types for the business owning `tenantId`.
   *
   * Clients hang off a business by `tenantId` (`businesses.tenantId` is
   * unique), so this is the bridge from a client row to the integrations that
   * may carry a company profile for it.
   */
  async listEnabledTypesForTenant(
    tenantId: string | null,
  ): Promise<EIntegrationType[]> {
    if (!tenantId) return [];
    const business = await this.businesses.findByTenantId(tenantId);
    if (!business) return [];

    const rows = await this.entity.getRepository().find({
      where: { businessId: business.id, isEnabled: true, deletedAt: IsNull() },
      select: ["type"],
    });
    return rows.map((row) => row.type);
  }

  /**
   * Guards every write of an integration-scoped company profile — a client may
   * only carry an FBR/PRA profile while its business actually has that
   * integration enabled.
   */
  async assertEnabledForTenant(
    tenantId: string | null,
    type: EIntegrationType,
  ): Promise<void> {
    const enabled = await this.listEnabledTypesForTenant(tenantId);
    if (!enabled.includes(type)) {
      throw new BadRequestException(
        `This business does not have an enabled ${type} integration`,
      );
    }
  }

  /** Enabled integrations of the business owning `tenantId`. */
  async listEnabledForTenant(
    tenantId: string | null,
  ): Promise<BusinessIntegrationEntity[]> {
    if (!tenantId) return [];
    const business = await this.businesses.findByTenantId(tenantId);
    if (!business) return [];

    return this.entity.getRepository().find({
      where: { businessId: business.id, isEnabled: true, deletedAt: IsNull() },
    });
  }

  /**
   * The tax authorities the seller can file a new billing with, each with the
   * seller profile it files under.
   */
  async listEnabledOptions(
    tenantId: string | null,
  ): Promise<IBillingIntegrationOption[]> {
    const integrations = await this.listEnabledForTenant(tenantId);

    return Promise.all(
      integrations.map(async (integration) => {
        const info = await this.companies.findForIntegration(
          integration.companyId,
        );
        return {
          type: integration.type,
          currency: integration.currency,
          conversionRate: null,
          companyName: info?.companyName ?? null,
          ntn: info?.ntn ?? null,
          status: null,
          submittedAt: null,
          invoices: null,
          sandboxStatus: null,
          sandboxSubmittedAt: null,
          sandboxInvoices: null,
          sandboxConversionRate: null,
          sandboxVerified: false,
          canVerify: Boolean(
            this.config.getOrThrow<TaxAuthoritiesConfig>("taxAuthorities")
              .authorities[integration.type].validateApi,
          ),
        };
      }),
    );
  }

  /**
   * What a billing is filed with for one authority: the token of the chosen
   * account (sandbox or live), POS and tax profile. Null when the seller has no
   * enabled integration of that type.
   *
   * The business's row, read directly by type — `(businessId, type)` is unique.
   * Tokens are `select: false` on the entity, so they are selected here and
   * nowhere else.
   */
  async findFiling(
    tenantId: string | null,
    type: EIntegrationType,
    environment: EIntegrationEnvironment,
  ): Promise<IntegrationFiling | null> {
    if (!tenantId) return null;

    const business = await this.businesses.findByTenantId(tenantId);
    if (!business) return null;
    const row = await this.entity
      .getRepository()
      .createQueryBuilder("integration")
      .addSelect(
        environment === EIntegrationEnvironment.SANDBOX
          ? "integration.testToken"
          : "integration.token",
      )
      .where("integration.businessId = :businessId", { businessId: business.id })
      .andWhere("integration.type = :type", { type })
      .andWhere("integration.isEnabled = true")
      .andWhere("integration.deletedAt IS NULL")
      .getOne();
    if (!row) return null;

    return {
      token:
        environment === EIntegrationEnvironment.SANDBOX ? row.testToken : row.token,
      currency: row.currency,
      posId: row.posId,
      // The integration's own seller company — never the business's.
      company: await this.companies.findForIntegration(row.companyId),
    };
  }

  /**
   * Integrations follow the business's subscription plan: every type the plan
   * allows is enabled (created or restored if missing), every other type is
   * disabled. Pass `[]` when the subscription is suspended or cancelled.
   * Company details / tokens on existing rows are left untouched.
   */
  async syncWithPlan(
    businessId: string,
    allowedTypes: readonly EIntegrationType[],
  ): Promise<void> {
    const repo = this.entity.getRepository();
    const allowed = new Set(allowedTypes);
    const rows = await repo.find({ where: { businessId }, withDeleted: true });

    for (const row of rows) {
      const enable = allowed.has(row.type);
      if (enable && row.deletedAt) await repo.restore(row.id);
      if (row.isEnabled !== enable) {
        await repo.update(row.id, { isEnabled: enable });
      }
    }

    const existing = new Set(rows.map((row) => row.type));
    for (const type of allowed) {
      if (existing.has(type)) continue;
      await this.entity.create({ businessId, type, isEnabled: true });
    }

    this.logger.log(
      `Integrations synced for business ${businessId}: enabled [${[...allowed].join(", ")}]`,
    );
  }

  async get(id: string): Promise<IBusinessIntegration> {
    const row = await this.entity.get(id, {
      _relations: ["business", "company"],
    });
    if (!row) throw new NotFoundException("Business integration not found");
    const [withFlags] = await this.withTokenFlags([row]);
    return withFlags;
  }

  async create(
    input: TCreateBusinessIntegrationInput,
  ): Promise<TCreateBusinessIntegrationResponse> {
    const business = await this.businesses.findById(input.businessId);
    // Entity-only read (no module import) — business-subscriptions already
    // depends on this module through billings.
    const active = await this.entityService
      .getRepository(BusinessSubscriptionEntity)
      .findOne({
        where: {
          businessId: input.businessId,
          status: ESubscriptionAssignmentStatus.ACTIVE,
        },
        relations: ["subscription"],
      });
    const type = input.type as EIntegrationType;
    // The platform business has no plan of its own.
    if (
      !(await this.businesses.isPlatform(business)) &&
      !active?.subscription?.integrationTypes?.includes(type)
    ) {
      throw new BadRequestException(
        `The business's active subscription does not allow ${type} integration`,
      );
    }

    const existing = await this.entity.list(
      {
        page: 1,
        limit: 1,
        businessId: input.businessId,
        type: input.type,
      },
      { access: [] },
    );
    if (existing.data.length > 0) {
      throw new ConflictException(
        `Business already has a ${input.type} integration`,
      );
    }

    // The integration's tax profile is its own SELLER company — the identity
    // it files under. Its NTN is deliberately unconstrained: a business may file
    // the same number with FBR and PRA both. Omit `company` to fall back to the
    // business's own company at submission time.
    /**
     * A seller company's authority is not a choice — it is the integration it
     * belongs to. So it is set from `type` here rather than asked for on the
     * form, which is why the integrate form has no tax-authority field.
     */
    const company = input.company
      ? await this.companies.createFor(
          { ...input.company, integrationType: input.type },
          business?.userId ?? null,
          await this.businesses.platformTenantId(),
          ECompanyType.SELLER,
        )
      : null;

    const row = await this.entity.create({
      // The platform's tenant, like the business's own company: integrations
      // are the platform owner's records. Lookups go by `businessId`.
      tenantId: await this.businesses.platformTenantId(),
      businessId: input.businessId,
      type: input.type as EIntegrationType,
      currency: input.currency ?? ESubscriptionBillingCurrency.USD,
      // New integrations start on; only the platform owner turns one off.
      isEnabled: true,
      posId: input.posId ?? null,
      companyId: company?.id ?? null,
    });

    this.logger.log(`Business integration created: ${row.id} (${row.type})`);
    return {
      message: "Business integration created successfully",
      id: row.id,
    };
  }

  async update(
    id: string,
    input: TUpdateBusinessIntegrationInput,
  ): Promise<IMessageResponse> {
    const existing = await this.get(id);
    const { company, ...columns } = input;

    let companyId = existing.companyId ?? null;
    if (company) {
      // As on create: the seller's authority follows the integration.
      const withAuthority = { ...company, integrationType: existing.type };
      if (companyId) {
        await this.companies.update(companyId, withAuthority);
      } else {
        const business = await this.businesses.findById(existing.businessId);
        const created = await this.companies.createFor(
          withAuthority,
          business?.userId ?? null,
          await this.businesses.platformTenantId(),
          ECompanyType.SELLER,
        );
        companyId = created.id;
      }
    }

    await this.entity.update(
      id,
      { ...columns, ...(company ? { companyId } : null) },
    );
    this.logger.log(`Business integration updated: ${id}`);
    return { message: "Business integration updated successfully" };
  }

  /**
   * Set or clear the live or the sandbox token — its own action, so a token is
   * never sent with the integration form.
   */
  async setToken(
    id: string,
    input: TSetBusinessIntegrationTokenData,
  ): Promise<IMessageResponse> {
    await this.get(id);
    const column =
      input.environment === EIntegrationEnvironment.SANDBOX ? "testToken" : "token";
    await this.entity.update(id, { [column]: input.token });
    const which =
      input.environment === EIntegrationEnvironment.SANDBOX ? "Sandbox" : "Production";
    this.logger.log(`Business integration ${which.toLowerCase()} token set: ${id}`);
    return {
      message: input.token
        ? `${which} token saved`
        : `${which} token removed`,
    };
  }

  /**
   * Switch one integration on or off — the platform owner's action, kept apart
   * from `update` so the business-facing form can never carry it.
   */
  async setEnabled(id: string, isEnabled: boolean): Promise<IMessageResponse> {
    await this.get(id);
    await this.entity.update(id, { isEnabled }, undefined, { access: [] });
    this.logger.log(
      `Business integration ${isEnabled ? "enabled" : "disabled"}: ${id}`,
    );
    return {
      message: `Business integration ${isEnabled ? "enabled" : "disabled"} successfully`,
    };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.get(id);
    await this.entity.softDelete(id, undefined, { access: [] });
    this.logger.log(`Business integration removed: ${id}`);
    return { message: "Business integration removed successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Business integration restored successfully" };
  }
}
