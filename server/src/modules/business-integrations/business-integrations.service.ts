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
  EIntegrationType,
  EResource,
  type IBillingIntegrationOption,
  type IBusinessIntegration,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessIntegrationListQuery,
  type TCreateBusinessIntegrationInput,
  type TCreateBusinessIntegrationResponse,
  type TUpdateBusinessIntegrationInput,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { ConfigService } from "@nestjs/config";
import { IsNull } from "typeorm";
import type { PlatformOwnerConfig } from "../../config";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { BaseBusinessService, PermissionsService } from "../../common/base";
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
  PlatformCompanyService,
} from "../companies";
import { BusinessIntegrationEntity } from "./entities";

/** What a billing is filed with: the seller's credentials and tax profile. */
export type IntegrationFiling = {
  /** The authority's API token — the submission refuses to file without one. */
  token: string | null;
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
    private readonly platformCompany: PlatformCompanyService,
    private readonly config: ConfigService,
  ) {
    this.entity = this.entityService.bind(
      BusinessIntegrationEntity,
      BUSINESS_INTEGRATION_QUERY,
    );
  }

  /** The platform's own integrations, from env (`PLATFORM_*`). */
  private get platform(): PlatformOwnerConfig {
    return this.config.getOrThrow<PlatformOwnerConfig>("platformOwner");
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

  list(
    query: TBusinessIntegrationListQuery,
  ): Promise<IPaginatedResponse<IBusinessIntegration>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["business", "company"],
      },
      { access: [] },
    );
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
    // No tenant is the platform itself — its integrations come from env.
    if (!tenantId) return this.platform.integrationTypes;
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
   * seller profile it files under. No tenant is the platform itself, whose
   * integrations and company come from env.
   */
  async listEnabledOptions(
    tenantId: string | null,
  ): Promise<IBillingIntegrationOption[]> {
    if (!tenantId) {
      const company = this.platformCompany.get();
      return this.platform.integrationTypes.map((type) => ({
        type,
        companyName: company?.companyName ?? null,
        ntn: company?.ntn ?? null,
        status: null,
        submittedAt: null,
        invoices: null,
      }));
    }
    const integrations = await this.listEnabledForTenant(tenantId);

    return Promise.all(
      integrations.map(async (integration) => {
        const info = await this.companies.findForIntegration(
          integration.companyId,
        );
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

  /**
   * What a billing is filed with for one authority: the seller's token, POS and
   * tax profile. Null when the seller has no enabled integration of that type.
   *
   * No tenant is the platform itself, read from env. Otherwise it is the
   * business's row, read directly by type — `(businessId, type)` is unique.
   * Token is `select: false` on the entity, so it is selected here and nowhere
   * else.
   */
  async findFiling(
    tenantId: string | null,
    type: EIntegrationType,
  ): Promise<IntegrationFiling | null> {
    if (!tenantId) {
      const { integrationTypes, integrations } = this.platform;
      if (!integrationTypes.includes(type)) return null;
      return {
        ...integrations[type],
        company: this.platformCompany.get(),
      };
    }

    const business = await this.businesses.findByTenantId(tenantId);
    if (!business) return null;
    const row = await this.entity
      .getRepository()
      .createQueryBuilder("integration")
      .addSelect("integration.token")
      .where("integration.businessId = :businessId", { businessId: business.id })
      .andWhere("integration.type = :type", { type })
      .andWhere("integration.isEnabled = true")
      .andWhere("integration.deletedAt IS NULL")
      .getOne();
    if (!row) return null;


    return {
      token: row.token,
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
      access: [],
      _relations: ["business", "company"],
    });
    if (!row) throw new NotFoundException("Business integration not found");
    return row;
  }

  async create(
    input: TCreateBusinessIntegrationInput,
  ): Promise<TCreateBusinessIntegrationResponse> {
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
    if (!active?.subscription?.integrationTypes?.includes(type)) {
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
    const business = await this.businesses.findById(input.businessId);
    /**
     * A seller company's authority is not a choice — it is the integration it
     * belongs to. So it is set from `type` here rather than asked for on the
     * form, which is why the integrate form has no tax-authority field.
     */
    const company = input.company
      ? await this.companies.createFor(
          { ...input.company, integrationType: input.type },
          business?.userId ?? null,
          null,
          ECompanyType.SELLER,
        )
      : null;

    const row = await this.entity.create({
      businessId: input.businessId,
      type: input.type as EIntegrationType,
      // New integrations start on; only the platform owner turns one off.
      isEnabled: true,
      token: input.token ?? null,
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
          null,
          ECompanyType.SELLER,
        );
        companyId = created.id;
      }
    }

    await this.entity.update(
      id,
      { ...columns, ...(company ? { companyId } : null) },
      undefined,
      { access: [] },
    );
    this.logger.log(`Business integration updated: ${id}`);
    return { message: "Business integration updated successfully" };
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
