import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EIntegrationType,
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessIntegrationListQuery,
  type TCreateBusinessIntegrationData,
  type TCreateBusinessIntegrationResponse,
  type TUpdateBusinessIntegrationData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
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
  ): Promise<IPaginatedResponse<BusinessIntegrationEntity>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["business"],
      },
      { access: [] },
    );
  }

  async get(id: string): Promise<BusinessIntegrationEntity> {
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
      isRegistered: input.isRegistered ?? false,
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
    const patch: Partial<BusinessIntegrationEntity> = {};
    if (input.isEnabled !== undefined) patch.isEnabled = input.isEnabled;
    if (input.token !== undefined) patch.token = input.token;
    if (input.ntn !== undefined) patch.ntn = input.ntn;
    if (input.companyName !== undefined) patch.companyName = input.companyName;
    if (input.companyAddress !== undefined)
      patch.companyAddress = input.companyAddress;
    if (input.companyPhoneNumber !== undefined)
      patch.companyPhoneNumber = input.companyPhoneNumber;
    if (input.companyProvince !== undefined)
      patch.companyProvince = input.companyProvince;
    if (input.companyCountry !== undefined)
      patch.companyCountry = input.companyCountry;
    if (input.isRegistered !== undefined)
      patch.isRegistered = input.isRegistered;
    await this.entity.update(id, patch, undefined, { access: [] });
    this.logger.log(`Business integration updated: ${id}`);
    return { message: "Business integration updated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.get(id);
    await this.entity.softDelete(id, undefined, { access: [] });
    this.logger.log(`Business integration removed: ${id}`);
    return { message: "Business integration removed successfully" };
  }
}
