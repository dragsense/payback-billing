import {
  Injectable, Logger, OnModuleInit, UnauthorizedException, ConflictException,
  BadRequestException, ForbiddenException
} from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { In, IsNull, type EntityManager } from "typeorm";
import {
  EResource,
  EUserLevels,
  DEFAULT_USER_PREFERENCES,
  type ITwoFactorStatus,
  type TCreateUserData,
  type TOperatorTwoFactorData,
  type TOwnerRefData,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import { EntityService } from "../../common/database";
import { ClientEntity } from "../clients/entities/client.entity";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities/client-subscription.entity";
import { ScheduleService } from "../../common/schedule";
import { ConfigService } from "@nestjs/config";
import { RefreshTokenEntity } from "../auth/entities/refresh-token.entity";
import { markSessionsRevoked } from "../../common/auth";
import { CacheService } from "../../common/cache";
import type { AuthConfig } from "../../config";
import { TwoFactorService } from "../auth/services/two-factor.service";
import {
  BaseSettingsService,
  BaseUsersService,
  BusinessEntity,
  type TUserAccountFlags,
  PermissionsService,
  UserEntity,
} from "../../common/base";
import type { ListQueryInput } from "../../common/query";
import { generateStrongPassword } from "./generate-strong-password";
import { defaultPrivilegePermissionsForLevel } from "./user-level-permissions";

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly baseUsers: BaseUsersService,
    private readonly permissions: PermissionsService,
    private readonly settings: BaseSettingsService,
    private readonly entityService: EntityService,
    private readonly schedules: ScheduleService,
    private readonly moduleRef: ModuleRef,
    private readonly cache: CacheService,
    private readonly config: ConfigService,
  ) { }

  /**
   * Resolved at call time: AuthModule already reaches this module (through
   * business subscriptions), so importing it here would be circular.
   */
  private get twoFactor(): TwoFactorService {
    return this.moduleRef.get(TwoFactorService, { strict: false });
  }

  /**
   * End every session of these users — refresh tokens revoked, live access
   * tokens refused (see `markSessionsRevoked`). `TokenService.revokeAllForUser`
   * does the same; its file can't be imported here (circular).
   */
  private async endSessions(userIds: string[]): Promise<void> {
    await this.entityService
      .getRepository(RefreshTokenEntity)
      .update({ userId: In(userIds), revoked: false }, { revoked: true });
    const ttl = this.config.getOrThrow<AuthConfig>("auth").accessTtlSeconds;
    for (const id of userIds) await markSessionsRevoked(this.cache, id, ttl);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.USERS);
  }



  /** Every permission name the user holds — direct, level privileges, roles. */
  permissionNames(user: UserEntity): Promise<string[]> {
    return this.permissions.resolveForUser(user);
  }

  /** One user by id — detail pages showing an owner / recipient. */
  get(id: string): Promise<UserEntity> {
    return this.baseUsers.get(id);
  }

  /**
   * Staff may look after users below them (clients) only — never an admin or
   * another staff member. Admins and the platform owner keep their reach.
   * Tenant-scoped through `get`, so another business's users read as missing.
   */
  async assertCanManage(actor: UserEntity, id: string): Promise<void> {
    if (actor.level <= EUserLevels.ADMIN) return;
    const target = await this.get(id);
    if (target.level <= actor.level) {
      throw new ForbiddenException("You can only manage users below your level");
    }
  }

  /**
   * Read through `get` first: it is tenant-scoped, so an admin only reaches
   * users of their own business, and a user they can't see reads as missing.
   */
  async getTwoFactor(id: string): Promise<ITwoFactorStatus> {
    const user = await this.get(id);
    return this.twoFactor.status(await this.twoFactor.identityId(user.id));
  }

  async setTwoFactor(
    id: string,
    actor: UserEntity,
    input: TOperatorTwoFactorData,
  ): Promise<ITwoFactorStatus> {
    const user = await this.get(id);
    if (user.level === EUserLevels.PLATFORM_OWNER) {
      throw new BadRequestException(
        "The platform owner's two-step methods are theirs to change",
      );
    }
    return this.twoFactor.setByOperator(actor, user.id, input);
  }

  /**
   * Searchable list, for pickers that attach an existing person to something new
   * — the owner on business create, the client on a company. `USER_QUERY` already
   * searches name and email.
   */
  list(query: ListQueryInput) {
    return this.baseUsers.list(query);
  }

  stats(query: ListQueryInput) {
    return this.baseUsers.stats(query);
  }

  /**
   * Soft delete a user and disable their login (and any paired account).
   * Never yourself or the platform owner, and never someone who still owns a
   * business or is a client — delete that record first, or it is orphaned.
   */
  async remove(id: string, actorId: string): Promise<{ message: string }> {
    if (id === actorId) {
      throw new BadRequestException("You cannot delete your own account");
    }
    const user = await this.baseUsers.get(id);
    if (user.level === EUserLevels.PLATFORM_OWNER) {
      throw new BadRequestException("The platform owner cannot be deleted");
    }
    const owns = await this.ownsLiveRecord(id);
    if (owns) {
      throw new ConflictException(
        owns === "business"
          ? "This user owns a business — delete the business first"
          : "This user is a client's portal account — delete the client first",
      );
    }
    await this.baseUsers.softDelete(id);
    await this.baseUsers.setActive(id, false);
    this.logger.log(`User deleted: ${id}`);
    return { message: "User deleted" };
  }

  /**
   * Whether the user still owns a live business or is a live client's portal
   * account — deleting them would orphan that record.
   */
  private async ownsLiveRecord(
    userId: string,
  ): Promise<"business" | "client" | null> {
    const business = await this.entityService
      .getRepository(BusinessEntity)
      .exists({ where: { userId, deletedAt: IsNull() } });
    if (business) return "business";
    const client = await this.entityService
      .getRepository(ClientEntity)
      .exists({ where: { userId, deletedAt: IsNull() } });
    return client ? "client" : null;
  }

  /** Undo {@link remove}: restore the row. Login stays off until activated. */
  async restore(id: string): Promise<{ message: string }> {
    await this.baseUsers.restore(id);
    this.logger.log(`User restored: ${id}`);
    return { message: "User restored" };
  }

  async createPlatformOwner(
    input: TCreateUserData & { password: string },
  ): Promise<UserEntity> {

    const existing = await this.baseUsers.findByLevel(
      EUserLevels.PLATFORM_OWNER,
      true,
    );
    if (existing) {
      this.logger.log(
        `Platform owner already exists: ${existing.email}`,
      );
      throw new ConflictException("Platform owner already exists");
    }

    const user = await this.baseUsers.createUser({
      ...input,
      isPlatformOwner: true,
      isAdministrative: true,
    },
      EUserLevels.PLATFORM_OWNER,
      {
        afterCreate: (created, manager) => this.afterCreateUser(created, manager),
      });
    this.logger.log(`Platform owner created: ${user.email}`);
    return user;
  }

  /**
   * Creates a portal/tenant user (SUPER_ADMIN / CLIENT / STAFF) */
  async createUser(
    input: TCreateUserData & TUserAccountFlags & { password?: string },
    level: EUserLevels,
    manager?: EntityManager,
  ): Promise<{ user: UserEntity; password: string }> {

    if (level === EUserLevels.PLATFORM_OWNER) {
      this.logger.log(
        `Platform owner already exists`,
      );
      throw new ConflictException("Cannot create platform owner: a platform owner already exists");
    }

    const password = input.password ?? generateStrongPassword(12);

    const user = await this.baseUsers.createUser(
      { ...input, password },
      level,
      { afterCreate: (created, mgr) => this.afterCreateUser(created, mgr) },
      manager,
    );
    this.logger.log(`User created: ${user.email}`);
    return { user, password };
  }

  /**
   * Resolve a "pick existing or create new" owner reference.
   *
   * `existing` loads the user and only checks it is there — a person may
   * legitimately own businesses and be a client elsewhere, so we do not police
   * their level. `new` creates the user exactly as before, which is the only
   * branch that produces a password to hand back.
   *
   * Returns `password: null` for an existing user, so callers can tell whether
   * they have credentials to show.
   */
  async resolveOwnerRef(
    ref: TOwnerRefData,
    level: EUserLevels,
    manager?: EntityManager,
    flags?: TUserAccountFlags,
  ): Promise<{ user: UserEntity; password: string | null }> {
    if (ref.mode === "existing") {
      const user = await this.baseUsers.findById(ref.userId);
      if (!user) {
        throw new BadRequestException("The selected user no longer exists");
      }
      return { user, password: null };
    }

    const { mode: _mode, ...input } = ref;
    const created = await this.createUser(
      { ...input, ...flags },
      level,
      manager,
    );
    return { user: created.user, password: created.password };
  }

  /**
   * `skipTenantScope`: a business admin edited from the platform side lives
   * in the business's tenant, not the caller's — the caller checks reach.
   */
  async updateUser(
    userId: string,
    input: TUpdateUserData,
    opts: { skipTenantScope?: boolean } = {},
  ): Promise<UserEntity> {
    if (input.isActive === false) {
      const target = await this.baseUsers.findById(userId, true);
      if (target?.level === EUserLevels.PLATFORM_OWNER) {
        throw new BadRequestException(
          "The platform owner cannot be deactivated",
        );
      }
    }
    const user = await this.baseUsers.updateUser(userId, input, opts);
    if (input.isActive === false) await this.cancelSchedulesOf(user);
    this.logger.log(`User updated: ${user.email}`);
    return user;
  }

  /**
   * A switched-off login stops what runs on its behalf, as deactivating its
   * client or business does: a client's subscription schedules, or every
   * schedule in the businesses an owner holds.
   */
  private async cancelSchedulesOf(user: UserEntity): Promise<void> {
    if (user.level === EUserLevels.CLIENT) {
      const subscriptions = await this.entityService
        .getRepository(ClientSubscriptionEntity)
        .createQueryBuilder("subscription")
        .innerJoin(ClientEntity, "client", "client.id = subscription.clientId")
        .where("client.userId = :userId", { userId: user.id })
        .select("subscription.id", "id")
        .getRawMany<{ id: string }>();
      await this.schedules.cancelActiveByEntities(
        subscriptions.map((row) => row.id),
      );
    } else if (user.level === EUserLevels.SUPER_ADMIN) {
      const businesses = await this.entityService
        .getRepository(BusinessEntity)
        .find({ where: { userId: user.id, deletedAt: IsNull() } });
      for (const business of businesses) {
        if (business.tenantId) {
          await this.schedules.cancelActiveByTenant(business.tenantId);
        }
      }
    }
  }


  /** Login on/off for a user (and its paired `refUserId` account). */
  setActive(userId: string, isActive: boolean): Promise<void> {
    return this.baseUsers.setActive(userId, isActive);
  }

  async changePassword(user: UserEntity, currentPassword: string, newPassword: string): Promise<UserEntity> {

    // By id — an email can belong to several rows (one per tenant).
    const full = await this.baseUsers.findByIdWithPassword(user.id);
    if (!full || !(await full.comparePassword(currentPassword))) {
      throw new UnauthorizedException("Current password is incorrect");
    }

    const updated = await this.baseUsers.updatePassword(user.id, newPassword);
    // Whoever else holds a session (stolen or forgotten) loses it — this
    // browser too; the client sends the user back to sign in.
    await this.endSessions([user.id]);
    return updated;
  }

  /**
   * An operator sets one account's login password — no current password, no
   * OTP. Goes through `updatePasswordWithPaired`, so a paired row moves with
   * it, and every session those accounts hold is revoked so the old password
   * can't stay alive.
   */
  async setPassword(
    userId: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const user = await this.baseUsers.findById(userId);
    if (!user) {
      throw new BadRequestException("User not found");
    }
    const changed = await this.baseUsers.updatePasswordWithPaired(
      user.id,
      newPassword,
    );
    await this.endSessions(changed);
    return { message: "Password updated" };
  }

  /**
   * afterCreate: level privilege bundle + default settings
   * (`settings.entityId` = user.id). Direct permissions are not seeded —
   * those come from roles / dashboard grants.
   */
  private async afterCreateUser(
    user: UserEntity,
    manager: EntityManager,
  ): Promise<void> {
    const level = user.level as EUserLevels;
    await this.permissions.assignPrivilegeBundle(
      user.id,
      defaultPrivilegePermissionsForLevel(level),
      manager,
    );
    await this.settings.saveSettings(
      user.id,
      DEFAULT_USER_PREFERENCES,
      "",
      manager,
      // The new user's tenant, not the creator's request context.
      user.tenantId ?? null,
    );
  }
}
