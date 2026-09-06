import {
  ConflictException,
  Injectable,
} from "@nestjs/common";
import {
  EUserLevels,
  type TCreateBusinessOwnerUserData,
  type TCreateClientUserData,
  type TCreatePlatformOwnerData,
  type TCreateStaffUserData,
} from "@payback-billing/contracts";
import { type EntityManager } from "typeorm";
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

  /** Bind a user to a business tenant (platform-owner seed). */
  async attachToTenant(
    id: string,
    tenantId: string,
  ): Promise<UserEntity | null> {
    const user = await this.findByIdForAuth(id);
    if (!user) return null;
    if (user.tenantId === tenantId) return user;
    user.tenantId = tenantId;
    return this.entity.getRepository().save(user);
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

  verifyPassword(user: UserEntity, password: string): Promise<boolean> {
    return user.comparePassword(password);
  }

  /** Plain password — `UserEntity.hashPassword` runs on save. */
  async updatePassword(
    userId: string,
    password: string,
  ): Promise<UserEntity> {
    await this.entity.require(userId, { access: [] });
    return this.entity.update(userId, { password });
  }

  /** Patch business owner profile (email / name). */
  async updateBusinessOwner(
    userId: string,
    input: Partial<TCreateBusinessOwnerUserData>,
  ): Promise<UserEntity> {
    await this.entity.require(userId, { access: [] });
    const patch: Partial<UserEntity> = {};
    if (input.email != null) {
      const email = input.email.toLowerCase().trim();
      const existingEmail = await this.findByEmail(email);
      if (existingEmail && existingEmail.id !== userId) {
        throw new ConflictException("Email already registered");
      }
      patch.email = email;
    }
    if (input.firstName != null) {
      patch.firstName = input.firstName.trim();
    }
    if (input.lastName != null) {
      patch.lastName = input.lastName.trim();
    }
    if (Object.keys(patch).length === 0) {
      return this.entity.require(userId, { access: [] });
    }
    return this.entity.update(userId, patch);
  }

  /**
   * Business owner account (SUPER_ADMIN) for create-business-with-user.
   * Pass `manager` to join an outer transaction.
   * Caller must supply a generated `password` (plain — hashed on save).
   */
  async createBusinessOwner(
    input: TCreateBusinessOwnerUserData & { password: string },
    tenantId: string,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    const existingEmail = await this.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException("Email already registered");
    }

    return this.entity.create(
      {
        email,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        password: input.password,
        level: EUserLevels.SUPER_ADMIN,
        tenantId,
        isActive: true,
        isVerified: true,
        isPlatformOwner: false,
        isAdministrative: true,
      },
      {
        beforeCreate: callbacks?.beforeCreate,
        afterCreate: callbacks?.afterCreate,
      },
      manager,
    );
  }

  /**
   * Client portal account (`EUserLevels.CLIENT`) — attaches to the calling
   * business's existing tenant (no new tenant, unlike `createBusinessOwner`).
   */
  async createClientUser(
    input: TCreateClientUserData & { password: string },
    tenantId: string,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    const existingEmail = await this.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException("Email already registered");
    }

    return this.entity.create(
      {
        email,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        password: input.password,
        level: EUserLevels.CLIENT,
        tenantId,
        isActive: true,
        isVerified: true,
        isPlatformOwner: false,
        isAdministrative: false,
      },
      {
        beforeCreate: callbacks?.beforeCreate,
        afterCreate: callbacks?.afterCreate,
      },
      manager,
    );
  }

  /** Patch client profile (email / name) — same fields as a business owner. */
  async updateClientUser(
    userId: string,
    input: Partial<TCreateClientUserData>,
  ): Promise<UserEntity> {
    return this.updateBusinessOwner(userId, input as TCreateBusinessOwnerUserData);
  }

  /**
   * Staff portal account (`EUserLevels.STAFF`) — attaches to the calling
   * business's existing tenant (no new tenant, unlike `createBusinessOwner`).
   */
  async createStaffUser(
    input: TCreateStaffUserData & { password: string },
    tenantId: string,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    const existingEmail = await this.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException("Email already registered");
    }

    return this.entity.create(
      {
        email,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        password: input.password,
        level: EUserLevels.STAFF,
        tenantId,
        isActive: true,
        isVerified: true,
        isPlatformOwner: false,
        isAdministrative: false,
      },
      {
        beforeCreate: callbacks?.beforeCreate,
        afterCreate: callbacks?.afterCreate,
      },
      manager,
    );
  }

  /** Patch staff profile (email / name) — same fields as a business owner. */
  async updateStaffUser(
    userId: string,
    input: Partial<TCreateStaffUserData>,
  ): Promise<UserEntity> {
    return this.updateBusinessOwner(userId, input as TCreateBusinessOwnerUserData);
  }

  /**
   * Idempotent bootstrap account — used by PlatformOwnerSeed in UsersModule.
   * Password hashing is handled by `UserEntity` hooks.
   */
  async createPlatformOwner(
    input: TCreatePlatformOwnerData,
    callbacks?: ICreateEntityCallbacks<UserEntity>,
  ): Promise<UserEntity> {
    const existingLevel = await this.findByLevel(EUserLevels.PLATFORM_OWNER);
    if (existingLevel) return existingLevel;

    return this.entity.create(
      {
        email: input.email.toLowerCase().trim(),
        firstName: input.firstName,
        lastName: input.lastName,
        password: input.password,
        level: EUserLevels.PLATFORM_OWNER,
        isActive: true,
        isVerified: true,
        isPlatformOwner: true,
        isAdministrative: true,
      },
      {
        beforeCreate: async (data, manager) => {
          const existingEmail = await this.findByEmail(String(data.email));
          if (existingEmail) {
            throw new ConflictException(
              "Platform owner email already registered at a different level",
            );
          }
          if (callbacks?.beforeCreate) {
            return callbacks.beforeCreate(data, manager);
          }
          return data;
        },
        afterCreate: callbacks?.afterCreate,
      } as ICreateEntityCallbacks<UserEntity>,
    );
  }
}
