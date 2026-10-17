import { ConflictException, Injectable } from "@nestjs/common";
import {
  EBusinessStatus,
  EUserLevels,
  businessListQuerySchema,
  filtersFromListSchema,
  type TCreateBusinessData,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { IsNull, type EntityManager } from "typeorm";
import {
  EntityService,
  type IBoundEntityService,
  type ICreateEntityCallbacks,
} from "../../database";
import { countWhere } from "../../query";
import type {
  EntityQueryConfig,
  ListQueryInput,
} from "../../query";
import { BusinessEntity } from "./entities";

export const BUSINESS_QUERY: EntityQueryConfig = {
  // One search box covers the business and its owner — name, domain,
  // owner's full name and email (the owner join is added automatically).
  alias: "business",
  searchable: [
    "name",
    "domain",
    "user.fullName",
    "user.firstName",
    "user.lastName",
    "user.email",
  ],
  sortable: ["createdAt", "updatedAt", "name", "domain"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(businessListQuerySchema),
  skipTenantScope: true,
  // Only the platform owner is unrestricted. Anyone else — a business owner
  // (SUPER_ADMIN) sits in the platform's tenant, so tenant scoping cannot
  // narrow them — gets the business they own and no other.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.PLATFORM_OWNER
      ? []
      : { type: "eq", column: "userId", value: userId ?? null },
};

type CreateBusinessInput = TCreateBusinessData & {
  tenantId: string;
  userId?: string | null;
};

type UpdateBusinessFieldsInput = Partial<
  Omit<TUpdateBusinessData, "user" | "company" | "features">
>;

@Injectable()
export class BaseBusinessService {
  private readonly entity: IBoundEntityService<BusinessEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(BusinessEntity, BUSINESS_QUERY);
  }

  list(query: ListQueryInput) {
    return this.entity.list(query);
  }

  /** The list page's figures, over the businesses its filters match. */
  stats(query: ListQueryInput) {
    const status = (value: EBusinessStatus) =>
      countWhere(`"business"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        active: status(EBusinessStatus.ACTIVE),
        suspended: status(EBusinessStatus.SUSPENDED),
      },
    );
  }

  /**
   * Persists a business row. Use `beforeCreate` to create the owner and
   * attach `userId` on the same transaction manager.
   */
  async create(
    input: CreateBusinessInput,
    callbacks?: ICreateEntityCallbacks<BusinessEntity>,
  ): Promise<BusinessEntity> {
    const taken = await this.findByDomain(input.domain);
    if (taken) {
      throw new ConflictException("That domain is already taken");
    }

    // `user` / `company` / `features` are nested create payloads, not columns.
    const {
      user: _user,
      company: _company,
      features: _features,
      ...columns
    } = input;

    return this.entity.create(
      {
        ...columns,
        userId: input.userId ?? null,
      },
      {
        beforeCreate: async (data, manager) => {
          let next = data;
          if (callbacks?.beforeCreate) {
            next = (await callbacks.beforeCreate(
              next,
              manager,
            )) as typeof data;
          }
          if (!next.userId) {
            throw new ConflictException("Business owner is required");
          }
     
          return next;
        },
        afterCreate: callbacks?.afterCreate,
      },
    );
  }

  async update(
    id: string,
    input: UpdateBusinessFieldsInput,
  ): Promise<BusinessEntity> {
    await this.get(id);
    if (input.domain) {
      const taken = await this.findByDomain(input.domain);
      if (taken && taken.id !== id) {
        throw new ConflictException("That domain is already taken");
      }
    }
    return this.entity.update(id, input, undefined);
  }

  async remove(id: string): Promise<BusinessEntity> {
    return this.entity.softDelete(id);
  }

  async restore(id: string): Promise<BusinessEntity> {
    return this.entity.restore(id);
  }

  /**
   * Business root-resolution lookups, by explicit id / tenantId / domain /
   * userId — used to establish tenant context (login, impersonation, session
   * refresh) or to enforce cross-tenant invariants (domain uniqueness,
   * one-business-per-user) that must see every tenant's rows. Deliberately
   * unscoped, like `BaseUsersService.findByEmail`.
   */
  findById(id: string): Promise<BusinessEntity | null> {
    return this.entity.getRepository().findOne({
      where: { id, deletedAt: IsNull() },
    });
  }

  findByTenantId(tenantId: string): Promise<BusinessEntity | null> {
    return this.entity.getRepository().findOne({
      where: { tenantId, deletedAt: IsNull() },
    });
  }

  /** The platform business — `isPlatform`, set by the seed. */
  findPlatform(): Promise<BusinessEntity | null> {
    return this.entity.getRepository().findOne({
      where: { isPlatform: true, deletedAt: IsNull() },
      order: { createdAt: "ASC" },
    });
  }

  /**
   * The platform business's tenant — where everything the platform owner keeps
   * about a business lives: its company, the company link, its integrations.
   */
  async platformTenantId(): Promise<string> {
    const platform = await this.findPlatform();
    if (!platform?.tenantId) {
      throw new Error("Platform business (isPlatform) not found");
    }
    return platform.tenantId;
  }

  /** Whether `business` is the platform's own. */
  async isPlatform(
    business: Pick<BusinessEntity, "isPlatform"> | null | undefined,
  ): Promise<boolean> {
    return Boolean(business?.isPlatform);
  }

  /** Whether `tenantId` is the platform business's tenant. */
  async isPlatformTenant(tenantId: string | null | undefined): Promise<boolean> {
    if (!tenantId) return false;
    return this.isPlatform(await this.findByTenantId(tenantId));
  }

  /** By stored `domain` — a bare label or a whole custom domain. */
  findByDomain(
    domain: string,
    manager?: EntityManager,
  ): Promise<BusinessEntity | null> {
    const repo = manager
      ? manager.getRepository(BusinessEntity)
      : this.entity.getRepository();
    return repo.findOne({
      where: { domain, deletedAt: IsNull() },
    });
  }

  findByUserId(
    userId: string,
    manager?: EntityManager,
  ): Promise<BusinessEntity | null> {
    const repo = manager
      ? manager.getRepository(BusinessEntity)
      : this.entity.getRepository();
    return repo.findOne({
      where: { userId, deletedAt: IsNull() },
      order: { createdAt: "ASC" },
    });
  }

  get(
    id: string,
    query: Pick<ListQueryInput, "_relations" | "_select"> = {},
  ): Promise<BusinessEntity> {
    return this.entity.require(id, {
      _relations: query._relations,
      _select: query._select,
    });
  }
}
