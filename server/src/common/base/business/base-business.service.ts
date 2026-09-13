import { ConflictException, Injectable } from "@nestjs/common";
import {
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
import type { EntityQueryConfig, ListQueryInput } from "../../query";
import { BusinessEntity } from "./entities";

export const BUSINESS_QUERY: EntityQueryConfig = {
  // One search box covers the business and its owner — name, subdomain,
  // owner's full name and email (the owner join is added automatically).
  alias: "business",
  searchable: [
    "name",
    "subdomain",
    "user.fullName",
    "user.firstName",
    "user.lastName",
    "user.email",
  ],
  sortable: ["createdAt", "updatedAt", "name", "subdomain"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(businessListQuerySchema),
};

type CreateBusinessInput = TCreateBusinessData & {
  tenantId: string;
  userId?: string | null;
};

type UpdateBusinessFieldsInput = Partial<
  Omit<TUpdateBusinessData, "user" | "companyInformation">
>;

@Injectable()
export class BaseBusinessService {
  private readonly entity: IBoundEntityService<BusinessEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(BusinessEntity, BUSINESS_QUERY);
  }

  list(query: ListQueryInput) {
    return this.entity.list(query, { access: [] });
  }

  /**
   * Persists a business row. Use `beforeCreate` to create the owner and
   * attach `userId` on the same transaction manager.
   */
  async create(
    input: CreateBusinessInput,
    callbacks?: ICreateEntityCallbacks<BusinessEntity>,
  ): Promise<BusinessEntity> {
    const taken = await this.findBySubdomain(input.subdomain);
    if (taken) {
      throw new ConflictException(
        "Business with this subdomain already exists",
      );
    }

    // `user` / `companyInformation` are nested create payloads, not columns.
    const { user: _user, companyInformation: _company, ...columns } = input;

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
          const existingForUser = await this.findByUserId(
            String(next.userId),
            manager,
          );
          if (existingForUser) {
            throw new ConflictException("User already has a business");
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
    if (input.subdomain) {
      const taken = await this.findBySubdomain(input.subdomain);
      if (taken && taken.id !== id) {
        throw new ConflictException(
          "Business with this subdomain already exists",
        );
      }
    }
    return this.entity.update(id, input);
  }

  async remove(id: string): Promise<BusinessEntity> {
    return this.entity.softDelete(id, undefined, { access: [] });
  }

  async restore(id: string): Promise<BusinessEntity> {
    return this.entity.restore(id, { access: [] });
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

  findBySubdomain(
    subdomain: string,
    manager?: EntityManager,
  ): Promise<BusinessEntity | null> {
    const repo = manager
      ? manager.getRepository(BusinessEntity)
      : this.entity.getRepository();
    return repo.findOne({
      where: { subdomain, deletedAt: IsNull() },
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
      access: [],
      _relations: query._relations,
      _select: query._select,
    });
  }
}
