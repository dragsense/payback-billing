import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EIntegrationType,
  EResource,
  type IBusinessIntegration,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessIntegrationListQuery,
  type TCreateBusinessIntegrationData,
  type TCreateBusinessIntegrationResponse,
  type TUpdateBusinessIntegrationData,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { BaseBusinessService, PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities/business-subscription.entity";
import { BusinessIntegrationEntity } from "./entities";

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

  list(
    query: TBusinessIntegrationListQuery,
  ): Promise<IPaginatedResponse<IBusinessIntegration>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["business", "companyLogo"],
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
      _relations: ["business"],
    });
    if (!row) throw new NotFoundException("Business integration not found");
    return row;
  }

  async create(
    input: TCreateBusinessIntegrationData,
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

    const row = await this.entity.create({
      businessId: input.businessId,
      type: input.type as EIntegrationType,
      isEnabled: input.isEnabled ?? true,
      token: input.token ?? null,
      ntn: input.ntn ?? null,
      companyName: input.companyName ?? null,
      companyAddress: input.companyAddress ?? null,
      companyPhoneNumber: input.companyPhoneNumber ?? null,
      companyProvince: input.companyProvince ?? null,
      companyCountry: input.companyCountry ?? null,
      companyLogoId: input.companyLogoId ?? null,
      isRegistered: input.isRegistered ?? false,
      bankNotes: input.bankNotes ?? null,
    });

    this.logger.log(`Business integration created: ${row.id} (${row.type})`);
    return {
      message: "Business integration created successfully",
      id: row.id,
    };
  }

  async update(
    id: string,
    input: TUpdateBusinessIntegrationData,
  ): Promise<IMessageResponse> {
    await this.get(id);
    await this.entity.update(id, input, undefined, { access: [] });
    this.logger.log(`Business integration updated: ${id}`);
    return { message: "Business integration updated successfully" };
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
