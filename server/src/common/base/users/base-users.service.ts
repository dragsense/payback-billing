import {
  ConflictException,
  Injectable,
} from "@nestjs/common";
import {
  EUserLevels,
  filtersFromListSchema,
  userListQuerySchema,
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
import {
  countWhere,
  type EntityKey,
  type EntityQueryConfig,
  type ListQueryInput,
} from "../../query";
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
  filters: filtersFromListSchema(userListQuerySchema),
  // A business owner or client reaches only their own user row; everyone else
  // every user in the tenant (the route's permission decides the rest).
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN || userLevel === EUserLevels.CLIENT
      ? { type: "eq", column: "id", value: userId ?? null }
      : [],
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
   * Used in domain-tenant mode where a business's SUPER_ADMIN and its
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

  /**
   * Email lookup inside one tenant (`null` = users without a tenant). Email is
   * unique per tenant (see `UserEntity`), so this returns at most one row.
   */
  findByEmailInTenant(
    email: string,
    tenantId: string | null,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    const qb = this.emailQuery(email, opts);
    if (tenantId) {
      qb.andWhere("user.tenantId = :tenantId", { tenantId });
    } else {
      qb.andWhere("user.tenantId IS NULL");
    }
    return qb.getOne();
  }

  /** By id with the password hash loaded — for current-password checks. */
  findByIdWithPassword(id: string): Promise<UserEntity | null> {
    return this.entity
      .getRepository()
      .createQueryBuilder("user")
      .addSelect("user.password")
      .where("user.id = :id", { id })
      .andWhere("user.deletedAt IS NULL")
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

  /**
   * A business owner's paired ADMIN row in one business's tenant
   * (`refUserId` = owner) — what "open business" signs in as, same as old
   * Payback's tenant-user lookup.
   */
  findPairedAdmin(
    ownerUserId: string,
    tenantId: string,
  ): Promise<UserEntity | null> {
    return this.entity
      .getRepository()
      .createQueryBuilder("user")
      .where("user.refUserId = :ownerUserId", { ownerUserId })
      .andWhere("user.tenantId = :tenantId", { tenantId })
      .andWhere("user.level = :level", { level: EUserLevels.ADMIN })
      .andWhere("user.deletedAt IS NULL")
      .getOne();
  }

  findById(id: string, skipTenantScope: boolean = false): Promise<UserEntity | null> {
    
    return this.entity.get(id, { access: [], skipTenantScope });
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
    return this.entity.require(key, options);
  }

  /** Tenant-scoped; a business owner or client gets only their own row. */
  list(query: ListQueryInput) {
    return this.entity.list(query);
  }

  /** The list page's figures, over the users its filters match — scoped like `list`. */
  stats(query: ListQueryInput) {
    return this.entity.stats(
      query,
      {
        active: countWhere(`"user"."isActive" = true`),
        inactive: countWhere(`"user"."isActive" = false`),
        verified: countWhere(`"user"."isVerified" = true`),
      },
    );
  }

  /** Soft delete — the row stays (and can be restored); login is disabled separately. */
  softDelete(id: string): Promise<unknown> {
    return this.entity.softDelete(id, undefined, { access: [] });
  }

  restore(id: string): Promise<unknown> {
    return this.entity.restore(id, { access: [] });
  }

  findByLevel(
    level: number,
    skipTenantScope: boolean = false,
  ): Promise<UserEntity | null> {
    return this.entity.get({ level }, { access: [], skipTenantScope });
  }


  /** Plain password — `UserEntity.hashPassword` runs on save. */
  async updatePassword(
    userId: string,
    password: string,
  ): Promise<UserEntity> {
    await this.entity.require(userId, { access: [] });
    // Same reach as the lookup above — not narrowed to rows the caller created.
    return this.entity.update(userId, { password }, undefined, { access: [] });
  }

  /**
   * Password set by an operator (no current-password check): hashes it on the
   * target user, then mirrors the resulting hash onto any account paired
   * through `refUserId` — a business owner's domain ADMIN shares the
   * owner's hash (see `UserEntity.hashPassword`), so both must move together.
   * Returns every user id whose password changed.
   */
  async updatePasswordWithPaired(
    userId: string,
    password: string,
  ): Promise<string[]> {
    await this.updatePassword(userId, password);
    const repo = this.entity.getRepository();
    const paired = await repo.find({
      where: { refUserId: userId },
      select: { id: true },
    });
    if (!paired.length) return [userId];
    const stored = await repo
      .createQueryBuilder("user")
      .addSelect("user.password")
      .where("user.id = :id", { id: userId })
      .getOne();
    if (stored?.password) {
      // `repo.update` skips the @BeforeUpdate hook, so the hash is copied
      // as-is rather than hashed a second time.
      await repo.update({ refUserId: userId }, { password: stored.password });
    }
    return [userId, ...paired.map((row) => row.id)];
  }

  /** Patch a user's profile (email / name / gender / dateOfBirth). */
  async updateUser(
    userId: string,
    input: Partial<TUpdateUserData>,
    opts: { skipTenantScope?: boolean } = {},
  ): Promise<UserEntity> {
    const reach = { access: [], skipTenantScope: opts.skipTenantScope };
    const current = await this.entity.require(userId, reach);
    const email =
      input.email != null ? input.email.toLowerCase().trim() : null;
    if (email) {
      // Unique per tenant — only another user in the same tenant conflicts.
      const existingEmail = await this.findByEmailInTenant(
        email,
        current.tenantId ?? null,
      );
      if (existingEmail && existingEmail.id !== userId) {
        throw new ConflictException("Email already registered");
      }
    }

    // Same reach as the lookup above — not narrowed to rows the caller created.
    const updated = await this.entity.update(
      userId,
      toUserColumns(input),
      undefined,
      reach,
    );

    // Paired ADMIN rows (`refUserId`) share the owner's email — keep them on it.
    if (email) {
      await this.entity
        .getRepository()
        .update({ refUserId: userId }, { email });
    }

    return updated;
  }

  /**
   * Enable/disable login for this one user. Used when the row the user
   * belongs to (business, client, staff) is deleted/restored.
   *
   * A paired account (`refUserId`, a business owner's domain admin) is left
   * alone: an inactive owner already closes the business — its admin's login
   * is refused with "business not active" and live sessions get
   * `OWNER_INACTIVE` — and reactivating the owner reopens it without the
   * admin having to be switched back on separately.
   */
  async setActive(userId: string, isActive: boolean): Promise<void> {
    await this.entity.getRepository().update({ id: userId }, { isActive });
  }

  /** Create a new user account. */
  async createUser(
    input: TUserCreateInput,
    level: EUserLevels,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    // Unique per tenant — a business's paired ADMIN (tenant) may reuse its
    // owner's email (no tenant); a duplicate inside one tenant may not.
    // Left unset, the row takes the request's tenant — check that one.
    const existingEmail = await this.findByEmailInTenant(
      email,
      input.tenantId ?? RequestContext.get("tenantId") ?? null,
    );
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
