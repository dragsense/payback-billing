import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientListQuery,
  type TCreateClientData,
  type TCreateClientResponse,
  type TUpdateClientData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService, UserEntity } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import {
  CompanyInformationEntity,
  CompanyInformationService,
} from "../company-information";
import { UsersService } from "../users/users.service";
import { ClientEntity } from "./entities";

export const CLIENT_QUERY: EntityQueryConfig = {
  alias: "client",
  restrictedFields: ["user.password"],
  searchable: ["user.email", "user.fullName"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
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
  ) {
    this.entity = this.entityService.bind(ClientEntity, CLIENT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENTS);
    ActivityLogRegistry.register({
      module: "clients",
      endpoints: ["/api/clients"],
      methods: ["POST", "PATCH"],
    });
  }

  list(
    query: TClientListQuery,
  ): Promise<IPaginatedResponse<ClientEntity>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      { access: [] },
    );
  }

  async get(
    id: string,
  ): Promise<ClientEntity & { companyInformation?: CompanyInformationEntity | null }> {
    const client = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });
    if (!client.userId) return client;
    const companyInformation = await this.companyInformation.findByUserId(
      client.userId,
    );
    return Object.assign(client, { companyInformation });
  }

  /**
   * Creates the portal user (`EUserLevels.CLIENT`) via `beforeCreate`, same
   * shape as `BusinessService.create`.
   */
  async create(input: TCreateClientData): Promise<TCreateClientResponse> {
    const tenantId = RequestContext.get("tenantId");
    let clientUser!: UserEntity;
    let password!: string;

    const client = await this.entity.create(
      {},
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createClientUser(
            input.user,
            tenantId!,
            manager,
          );
          clientUser = created.user;
          password = created.password;
          return { ...data, userId: clientUser.id };
        },
      },
    );

    if (input.companyInformation) {
      try {
        await this.companyInformation.upsertForUser(
          clientUser.id,
          input.companyInformation,
          tenantId,
        );
      } catch (error) {
        this.logger.error(
          `Company information failed for client ${client.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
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
    const { user, companyInformation } = input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });

    if (user && existing.userId) {
      await this.users.updateClientUser(existing.userId, user);
    }
    if (companyInformation && existing.userId) {
      const { removeCompanyLogo: _remove, ...company } = companyInformation;
      await this.companyInformation.upsertForUser(
        existing.userId,
        company,
        existing.tenantId,
      );
    }

    this.logger.log(`Client updated: ${existing.id}`);
    return { message: "Client updated successfully" };
  }
}
