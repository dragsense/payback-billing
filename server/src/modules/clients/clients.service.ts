import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { IsNull, Repository } from "typeorm";
import {
  EIntegrationType,
  EResource,
  ESubscriptionAssignmentStatus,
  EUserLevels,
  clientListQuerySchema,
  filtersFromListSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientListQuery,
  type TCompanyInformationProfilesData,
  type TCreateClientData,
  type TCreateClientResponse,
  type TCreateCompanyInformationData,
  type TUpdateCompanyInformationData,
  type TUpdateClientData,
  type IClient,
  type TQuery
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { RequestContext } from "../../common/context";
import { PermissionsService, UserEntity } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessIntegrationsService } from "../business-integrations";
import { CompanyInformationService } from "../company-information";
import { UsersService } from "../users/users.service";
import { ClientEntity } from "./entities";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities";

export const CLIENT_QUERY: EntityQueryConfig = {
  alias: "client",
  restrictedFields: ["user.password"],
  searchable: [
    "user.email",
    "user.fullName",
    "user.firstName",
    "user.lastName",
    "user.phone",
  ],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(clientListQuerySchema),
};

@Injectable()
export class ClientsService implements OnModuleInit {
  private readonly logger = new Logger(ClientsService.name);
  private readonly entity: IBoundEntityService<ClientEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly users: UsersService,
    private readonly companyInformation: CompanyInformationService,
    private readonly businessIntegrations: BusinessIntegrationsService,
    @InjectRepository(ClientSubscriptionEntity)
    private readonly clientSubscriptions: Repository<ClientSubscriptionEntity>,
  ) {
    this.entity = this.entityService.bind(ClientEntity, CLIENT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENTS);
    ActivityLogRegistry.register({
      module: "clients",
      endpoints: ["/api/clients"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TClientListQuery,
  ): Promise<IPaginatedResponse<IClient>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      { access: [] },
    );
  }

  async get(id: string, query: Partial<TQuery> = {}): Promise<IClient> {
    return await this.entity.require(id, {
      access: [],
     _relations: query._relations ?? ["user"]
    });
  }

  /**
   * Which company profiles a client of this business may hold — the default
   * plus one tab per enabled integration. Lives here rather than on the
   * integrations endpoint so the client form does not need the
   * `BUSINESS_INTEGRATIONS` permission just to know which tabs to show.
   */
  async listCompanyProfileOptions(): Promise<EIntegrationType[]> {
    return this.businessIntegrations.listEnabledTypesForTenant(
      RequestContext.get("tenantId") ?? null,
    );
  }

  /** Soft delete — the client's portal login is disabled until restored. */
  /**
   * Delete / deactivate policy: a client with an ACTIVE subscription must have
   * it suspended first. Unlike a business, a client's schedules are left as-is.
   */
  private async assertNoActiveSubscription(
    clientId: string,
    action: "deactivate" | "delete",
  ): Promise<void> {
    const active = await this.clientSubscriptions.exist({
      where: {
        clientId,
        status: ESubscriptionAssignmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
    });
    if (active) {
      throw new ConflictException(
        `This client has an active subscription. Suspend the subscription first, then ${action} the client.`,
      );
    }
  }

  /** Deactivate blocks the client's login (`users.isActive`); activate restores it. */
  async setActive(id: string, active: boolean): Promise<IMessageResponse> {
    if (!active) await this.assertNoActiveSubscription(id, "deactivate");
    const row = await this.entity.require(id, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, active);
    this.logger.log(`Client ${active ? "activated" : "deactivated"}: ${id}`);
    return {
      message: active
        ? "Client activated successfully"
        : "Client deactivated successfully",
    };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.assertNoActiveSubscription(id, "delete");
    const row = await this.entity.softDelete(id, undefined, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, false);
    this.logger.log(`Client removed: ${id}`);
    return { message: "Client removed successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.entity.restore(id, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, true);
    this.logger.log(`Client restored: ${id}`);
    return { message: "Client restored successfully" };
  }

  /**
   * Creates the portal user (`EUserLevels.CLIENT`) via `beforeCreate`, same
   * shape as `BusinessService.create`.
   */
  async create(input: TCreateClientData): Promise<TCreateClientResponse> {
    let clientUser!: UserEntity;
    let password!: string;

    const profiles = this.toProfiles(
      input.companyProfiles,
      input.companyInformation,
    );
    // Validated before the portal user exists, so a rejected FBR/PRA profile
    // does not leave a half-created client behind.
    await this.assertIntegrationsAvailable(
      RequestContext.get("tenantId") ?? null,
      profiles,
    );

    const client = await this.entity.create(
      {},
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createUser(
            input.user,
            EUserLevels.CLIENT,
            manager,
          );
          clientUser = created.user;
          password = created.password;
          return { ...data, userId: clientUser.id };
        },
      },
    );

    if (clientUser && profiles.length > 0) {
      await this.saveCompanyProfiles(
        clientUser.id,
        clientUser.tenantId ?? null,
        profiles,
      );
    }

    this.logger.log(`Client created: ${client.id}`);
    return {
      message: "Client created successfully",
      credentials: { email: clientUser.email, password },
    };
  }

  async update(
    id: string,
    input: TUpdateClientData,
  ): Promise<IMessageResponse> {
    const { user, companyInformation, companyProfiles } = input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });

    const profiles = this.toProfiles(companyProfiles, companyInformation);
    if (profiles.length > 0 && existing.userId) {
      await this.assertIntegrationsAvailable(existing.tenantId, profiles);
    }

    if (user && existing.userId) {
      await this.users.updateUser(existing.userId, user);
    }
    if (profiles.length > 0 && existing.userId) {
      await this.saveCompanyProfiles(
        existing.userId,
        existing.tenantId,
        profiles,
      );
    }

    this.logger.log(`Client updated: ${existing.id}`);
    return { message: "Client updated successfully" };
  }

  /**
   * Normalises both payload shapes into one list. `companyInformation` is the
   * legacy single-profile field (still used by the billing import, which has
   * no form); `companyProfiles` is the tabbed form's default + integrations.
   * A profile present in both wins from `companyProfiles`.
   */
  private toProfiles(
    companyProfiles: TCompanyInformationProfilesData | undefined,
    companyInformation:
      | TCreateCompanyInformationData
      | TUpdateCompanyInformationData
      | undefined,
  ): TCompanyInformationProfilesData {
    const profiles = [...(companyProfiles ?? [])];
    const hasDefault = profiles.some((p) => !p.integrationType);
    if (companyInformation && !hasDefault) {
      profiles.push({ ...companyInformation, integrationType: null });
    }
    return profiles;
  }

  /**
   * A client may only carry an FBR/PRA profile while its business has that
   * integration enabled — the rule the client form's tabs mirror, enforced
   * here because the form is not the only way in.
   */
  private async assertIntegrationsAvailable(
    tenantId: string | null,
    profiles: TCompanyInformationProfilesData,
  ): Promise<void> {
    const types = profiles
      .map((profile) => profile.integrationType)
      .filter((type): type is EIntegrationType => Boolean(type));
    if (types.length === 0) return;

    const enabled =
      await this.businessIntegrations.listEnabledTypesForTenant(tenantId);
    const missing = [...new Set(types)].filter(
      (type) => !enabled.includes(type),
    );
    if (missing.length > 0) {
      throw new BadRequestException(
        `This business does not have an enabled ${missing.join(
          ", ",
        )} integration`,
      );
    }
  }

  private async saveCompanyProfiles(
    userId: string,
    tenantId: string | null,
    profiles: TCompanyInformationProfilesData,
  ): Promise<void> {
    for (const profile of profiles) {
      const {
        removeCompanyLogo: _remove,
        integrationType,
        ...company
      } = profile;
      await this.companyInformation.upsertForUser(
        userId,
        company,
        tenantId,
        integrationType ?? null,
      );
    }
  }
}
