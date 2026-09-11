import {
  ConflictException,
  Injectable,
} from "@nestjs/common";
import {
  EUserLevels,
  type TCreateUserData,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import { type EntityManager } from "typeorm";
import { RequestContext } from "../../context";
import {
  EntityService,
  type IBoundEntityService,
  type ICreateEntityCallbacks,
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


/** Extra account flags a caller may set alongside the contract profile fields. */
export type TUserAccountFlags = {
  tenantId?: string | null;
  refUserId?: string | null;
  isActive?: boolean;
  isVerified?: boolean;
  isPlatformOwner?: boolean;
  isAdministrative?: boolean;
};

export type TUserCreateInput = TCreateUserData &
  TUserAccountFlags & { password: string };

/**
 * Contract profile fields → entity columns. `dateOfBirth` is a `date` column
 * (stored/returned as `YYYY-MM-DD`), while the contract coerces it to a `Date`.
 */
export function toUserColumns(
  input: Partial<TUpdateUserData> & TUserAccountFlags,
): Partial<UserEntity> {
  const { dateOfBirth, email, firstName, lastName, ...rest } = input;
  const patch: Partial<UserEntity> = { ...rest } as Partial<UserEntity>;
  if (email != null) patch.email = email.toLowerCase().trim();
  if (firstName != null) patch.firstName = firstName.trim();
  if (lastName != null) patch.lastName = lastName.trim();
  if (dateOfBirth != null) {
    patch.dateOfBirth =
      dateOfBirth instanceof Date
        ? dateOfBirth.toISOString().slice(0, 10)
        : dateOfBirth;
  }
  return patch;
}
@Injectable()
export class BaseUsersService {
  private readonly entity: IBoundEntityService<UserEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(UserEntity, USER_QUERY);
  }
 
  /** Shared unscoped email query — `findByEmail` and its level-filtered variants. */
  private emailQuery(email: string, opts?: { withPassword?: boolean }) {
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
    return qb;
  }

  /**
   * Auth lookup — login happens before tenant context exists, so this must
   * search across every tenant; deliberately unscoped (no tenant/ACL filter).
   * `password` is `select: false` + restricted from client `_select`; load
   * it only when `withPassword` is true.
   */
  findByEmail(
    email: string,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    return this.emailQuery(email, opts).getOne();
  }


  /**
   * Same unscoped email lookup as `findByEmail`, restricted to a single level.
   * Used in subdomain-tenant mode where a business's SUPER_ADMIN and its
   * paired ADMIN row share one email (see `UserEntity.refUserId`).
   */
  findByEmailAndLevel(
    email: string,
    level: EUserLevels,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    return this.emailQuery(email, opts)
      .andWhere("user.level = :level", { level })
      .getOne();
  }

  /** Email lookup that skips one level — the main-domain counterpart. */
  findByEmailExcludingLevel(
    email: string,
    level: EUserLevels,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    return this.emailQuery(email, opts)
      .andWhere("user.level != :level", { level })
      .getOne();
  }

  /** The ADMIN row a business's subdomain resolves to. */
  findAdminForTenant(tenantId: string): Promise<UserEntity | null> {
    return this.entity
      .getRepository()
      .createQueryBuilder("user")
      .where("user.tenantId = :tenantId", { tenantId })
      .andWhere("user.level = :level", { level: EUserLevels.ADMIN })
      .andWhere("user.deletedAt IS NULL")
      .getOne();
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

  findByLevel(level: number): Promise<UserEntity | null> {
    return this.entity.get({ level }, { access: [] });
  }


  /** Plain password — `UserEntity.hashPassword` runs on save. */
  async updatePassword(
    userId: string,
    password: string,
  ): Promise<UserEntity> {
    await this.entity.require(userId, { access: [] });
    return this.entity.update(userId, { password });
  }

  /** Patch a user's profile (email / name / gender / dateOfBirth). */
  async updateUser(
    userId: string,
    input: Partial<TUpdateUserData>,
  ): Promise<UserEntity> {
    await this.entity.require(userId, { access: [] });
    if (input.email != null) {
      const email = input.email.toLowerCase().trim();
      const existingEmail = await this.findByEmail(email);
      if (existingEmail && existingEmail.id !== userId) {
        throw new ConflictException("Email already registered");
      }
    }

    return this.entity.update(userId, toUserColumns(input));
  }

  /**
   * Enable/disable login for a user and any account paired to it through
   * `refUserId` (e.g. a business owner's subdomain admin). Used when the
   * row the user belongs to (business, client, staff) is deleted/restored.
   */
  async setActive(userId: string, isActive: boolean): Promise<void> {
    const repo = this.entity.getRepository();
    await repo.update({ id: userId }, { isActive });
    await repo.update({ refUserId: userId }, { isActive });
  }

  /** Create a new user account. */
  async createUser(
    input: TUserCreateInput,
    level: EUserLevels,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    const existingEmail = await this.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException("Email already registered");
    }

    const { password, ...profile } = input;

    return this.entity.create(
      {
        ...toUserColumns(profile),
        password,
        level,
      },
      {
        beforeCreate: callbacks?.beforeCreate,
        afterCreate: callbacks?.afterCreate,
      },
      manager,
    );
  }
}
