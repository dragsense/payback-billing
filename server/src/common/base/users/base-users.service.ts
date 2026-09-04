import { Injectable } from "@nestjs/common";
import {
  EntityService,
  type IBoundEntityService,
  type IEntityMutationOptions,
} from "../../database";
import type { EntityKey, EntityQueryConfig, ListQueryInput } from "../../query";
import { UserEntity } from "./entities";

/** Client-facing query config — `password` stays restricted. */
export const USER_QUERY: EntityQueryConfig = {
  alias: "user",
  restrictedFields: ["password", "passwordHistory", "refUserId"],
  searchable: ["firstName", "lastName", "email", "fullName"],
  sortable: [
    "firstName",
    "lastName",
    "email",
    "createdAt",
    "updatedAt",
    "level",
  ],
  defaultSort: { field: "firstName", order: "ASC" },
};

@Injectable()
export class BaseUsersService {
  private readonly entity: IBoundEntityService<UserEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(UserEntity, USER_QUERY);
  }

  /**
   * Auth lookup — `password` is `select: false` + restricted from client
   * `_select`; load it only when `withPassword` is true.
   */
  findByEmail(
    email: string,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    const qb = this.entity
      .getRepository()
      .createQueryBuilder("user")
      .where("LOWER(user.email) = LOWER(:email)", {
        email: email.trim(),
      })
      .andWhere("user.deletedAt IS NULL");
    if (opts?.withPassword) {
      qb.addSelect("user.password");
    }
    return qb.getOne();
  }

  findById(id: string): Promise<UserEntity | null> {
    return this.entity.get(id, { access: [] });
  }

  /**
   * Session lookup for AuthGuard — no tenant/owner ACL (login is unscoped).
   */
  findByIdForAuth(id: string): Promise<UserEntity | null> {
    return this.entity
      .getRepository()
      .createQueryBuilder("user")
      .where("user.id = :id", { id })
      .andWhere("user.deletedAt IS NULL")
      .getOne();
  }

  requireById(id: EntityKey): Promise<UserEntity> {
    return this.entity.require(id, { access: [] });
  }

  get(key: EntityKey, options?: IEntityMutationOptions): Promise<UserEntity> {
    return this.entity.require(key, { access: [], ...options });
  }

  list(query: ListQueryInput) {
    return this.entity.list(query);
  }
}
