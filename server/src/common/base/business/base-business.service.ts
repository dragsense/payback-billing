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
import { RequestContext } from "../../context";
import { countWhere } from "../../query";
import type {
  AccessScope,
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
  skipTenantScope: true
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

  /**
   * Who may reach which business. Only the platform owner is unrestricted.
   * Anyone else — a business owner (SUPER_ADMIN) carries no tenant, so tenant
   * scoping cannot narrow them — gets the business they own and no other.
   */
  private access(): AccessScope | [] {
    if (RequestContext.get("userLevel") === EUserLevels.PLATFORM_OWNER) return [];
    return {
      type: "eq",
      column: "userId",
      value: RequestContext.get("userId") ?? null,
    };
  }

  list(query: ListQueryInput) {
    return this.entity.list(query, { access: this.access() });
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
      { access: this.access() },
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
      throw new ConflictException("That subdomain or domain is already taken");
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
        throw new ConflictException("That subdomain or domain is already taken");
      }
    }
    return this.entity.update(id, input);
  }

  async remove(id: string): Promise<BusinessEntity> {
    return this.entity.softDelete(id, undefined, { access: this.access() });
  }

  async restore(id: string): Promise<BusinessEntity> {
    return this.entity.restore(id, { access: this.access() });
  }

  /**
   * Business root-resolution lookups, by explicit id / tenantId / subdomain /
   * userId — used to establish tenant context (login, impersonation, session
   * refresh) or to enforce cross-tenant invariants (subdomain uniqueness,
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
      access: this.access(),
      _relations: query._relations,
      _select: query._select,
    });
  }
}
