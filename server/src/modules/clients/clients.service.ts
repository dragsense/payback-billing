import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import { IsNull } from "typeorm";
import {
  EClientType,
  EResource,
  ESubscriptionAssignmentStatus,
  EUserLevels,
  clientListQuerySchema,
  filtersFromListSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientListQuery,
  type TCreateClientData,
  type TCreateClientResponse,
  type TUpdateClientData,
  type IClient,
  type ICompany,
  type TQuery
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { RequestContext } from "../../common/context";
import { PermissionsService, UserEntity } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { CompaniesService } from "../companies";
import { UsersService } from "../users/users.service";
import { ClientEntity } from "./entities";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities";
import { ScheduleService } from "../../common/schedule";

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
    private readonly companies: CompaniesService,
    private readonly schedules: ScheduleService,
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

  /**
   * The list page's figures, over the clients its filters match. Active is
   * the portal user's flag, so the user join is always on.
   */
  stats(query: TClientListQuery) {
    return this.entity.stats(
      query,
      {
        active: countWhere(`"user"."isActive" = true`),
        inactive: countWhere(`"user"."isActive" = false`),
        portalAccess: countWhere(`"client"."portalAccess" = true`),
      },
      { access: [], _relations: ["user"] },
    );
  }

  async get(id: string, query: Partial<TQuery> = {}): Promise<IClient> {
    return await this.entity.require(id, {
      access: [],
     _relations: query._relations ?? ["user"]
    });
  }

  /**
   * The client's company (`clients.companyId`), or null when it has none.
   * Loads the client first, so a missing or out-of-scope id is a 404.
   */
  async getCompany(id: string): Promise<ICompany | null> {
    const client = await this.get(id, { _relations: [] });
    return client.companyId ? this.companies.get(client.companyId) : null;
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
    const active = await this.entityService.getRepository(ClientSubscriptionEntity).exist({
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

  /**
   * Deactivate blocks the client's login (`users.isActive`) and cancels every
   * active schedule of their subscriptions. Activate only restores login —
   * cancelled schedules stay cancelled.
   */
  async setActive(id: string, active: boolean): Promise<IMessageResponse> {
    if (!active) await this.assertNoActiveSubscription(id, "deactivate");
    const row = await this.entity.require(id, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, active);
    const cancelled = active ? 0 : await this.cancelSchedules(id);
    this.logger.log(
      `Client ${active ? "activated" : "deactivated"}: ${id}${active ? "" : ` (${cancelled} schedules cancelled)`}`,
    );
    return {
      message: active
        ? "Client activated successfully"
        : `Client deactivated successfully. ${cancelled} schedule(s) cancelled.`,
    };
  }

  /** Soft delete — login blocked and every subscription schedule cancelled. */
  async remove(id: string): Promise<IMessageResponse> {
    await this.assertNoActiveSubscription(id, "delete");
    const row = await this.entity.softDelete(id, undefined, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, false);
    const cancelled = await this.cancelSchedules(id);
    this.logger.log(`Client removed: ${id} (${cancelled} schedules cancelled)`);
    return {
      message: `Client removed successfully. ${cancelled} schedule(s) cancelled.`,
    };
  }

  /** The client's subscriptions' schedules — any status, so none is missed. */
  private async cancelSchedules(clientId: string): Promise<number> {
    const subscriptions = await this.entityService.getRepository(ClientSubscriptionEntity).find({
      where: { clientId },
      select: ["id"],
    });
    return this.schedules.cancelActiveByEntities(
      subscriptions.map((row) => row.id),
    );
  }

  async restore(id: string): Promise<IMessageResponse> {
    // The client's login stays off — activating the client is its own step.
    await this.entity.restore(id, { access: [] });
    this.logger.log(`Client restored: ${id}`);
    return { message: "Client restored successfully" };
  }

  /**
   * Creates the portal user (`EUserLevels.CLIENT`) via `beforeCreate`, same
   * shape as `BusinessService.create`.
   */
  async create(input: TCreateClientData): Promise<TCreateClientResponse> {
    let clientUser!: UserEntity;
    let password: string | null = null;

    const client = await this.entity.create(
      {
        ...portalRights(input.portalAccess, input.canCancelSubscription),
        clientType: input.clientType ?? EClientType.B2B,
        ...accountFields(input),
      },
      {
        beforeCreate: async (data, manager) => {
          // Existing user, or a new one — the same person may already be a
          // client of another business, since client rows are per tenant.
          const resolved = await this.users.resolveOwnerRef(
            input.user,
            EUserLevels.CLIENT,
            manager,
          );
          clientUser = resolved.user;
          password = resolved.password;
          return { ...data, userId: clientUser.id };
        },
        // A client has exactly one company, held by clients.companyId. Same
        // transaction as the client and its user: a taken NTN or a failed
        // company insert rolls everything back — no client without a company.
        // The NTN must be unused by any other client in this tenant — checked
        // through the clients table, never on companies.ntn, since the same NTN
        // is legitimate in another business.
        afterCreate: async (saved, manager) => {
          if (!input.company) return;
          const tenantId = saved.tenantId ?? null;
          await this.companies.assertNtnAvailable(input.company.ntn, {
            kind: "client",
            tenantId,
          });
          const company = await this.companies.createFor(
            input.company,
            clientUser.id,
            tenantId,
            undefined,
            manager,
          );
          await manager
            .getRepository(ClientEntity)
            .update(saved.id, { companyId: company.id });
        },
      },
    );

    this.logger.log(`Client created: ${client.id}`);
    return {
      message: "Client created successfully",
      ...(password
        ? { credentials: { email: clientUser.email, password } }
        : null),
    };
  }

  async update(
    id: string,
    input: TUpdateClientData,
  ): Promise<IMessageResponse> {
    const { user, company } = input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });

    if (user && existing.userId) {
      await this.users.updateUser(existing.userId, user);
    }

    if (company && existing.userId) {
      await this.companies.assertNtnAvailable(company.ntn, {
        kind: "client",
        tenantId: existing.tenantId,
        excludeCompanyId: existing.companyId ?? undefined,
      });
      if (existing.companyId) {
        await this.companies.update(existing.companyId, company);
      } else {
        const created = await this.companies.createFor(
          company,
          existing.userId,
          existing.tenantId,
        );
        await this.entity.update(
          existing.id,
          { companyId: created.id },
          undefined,
          { access: [] },
        );
      }
    }

    if (input.clientType !== undefined) {
      await this.entity.update(
        existing.id,
        { clientType: input.clientType },
        undefined,
        { access: [] },
      );
    }

    if (
      input.portalAccess !== undefined ||
      input.canCancelSubscription !== undefined
    ) {
      await this.entity.update(
        existing.id,
        portalRights(
          input.portalAccess ?? existing.portalAccess,
          input.canCancelSubscription ?? existing.canCancelSubscription,
        ),
        undefined,
        { access: [] },
      );
    }

    const account = accountFields(input);
    if (Object.keys(account).length > 0) {
      await this.entity.update(existing.id, account, undefined, { access: [] });
    }

    this.logger.log(`Client updated: ${existing.id}`);
    return { message: "Client updated successfully" };
  }

}

/**
 * The account fields a request actually sent — what the client owed to begin
 * with, their credit limit and their payment terms. A field left out is left
 * alone.
 */
function accountFields(input: {
  openingBalance?: number;
  openingBalanceCurrency?: string;
  /** Parsed by the schema to a number or `null`; typed loosely by its preprocess step. */
  creditLimit?: unknown;
  paymentTermsDays?: number;
}): Partial<
  Pick<
    ClientEntity,
    "openingBalance" | "openingBalanceCurrency" | "creditLimit" | "paymentTermsDays"
  >
> {
  return {
    ...(input.openingBalance !== undefined && {
      openingBalance: input.openingBalance,
    }),
    ...(input.openingBalanceCurrency !== undefined && {
      openingBalanceCurrency: input.openingBalanceCurrency,
    }),
    ...(input.creditLimit !== undefined && {
      creditLimit: input.creditLimit as number | null,
    }),
    ...(input.paymentTermsDays !== undefined && {
      paymentTermsDays: input.paymentTermsDays,
    }),
  };
}

/**
 * A client's portal rights as stored. Access defaults to on; cancelling one's
 * own subscription defaults to off, and is always off without access — a
 * client who cannot sign in has nothing to cancel from.
 */
function portalRights(
  portalAccess: boolean | undefined,
  canCancelSubscription: boolean | undefined,
): { portalAccess: boolean; canCancelSubscription: boolean } {
  const access = portalAccess ?? true;
  return {
    portalAccess: access,
    canCancelSubscription: access && (canCancelSubscription ?? false),
  };
}
