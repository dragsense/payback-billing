import {
  Injectable, Logger, OnModuleInit, UnauthorizedException, ConflictException,
  BadRequestException
} from "@nestjs/common";
import type { EntityManager } from "typeorm";
import {
  EResource,
  EUserLevels,
  getDefaultUserPreferences,
  type TCreateUserData,
  type TOwnerRefData,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import {
  BaseSettingsService,
  BaseUsersService,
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
  ) { }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.USERS);
  }



  /** One user by id — detail pages showing an owner / recipient. */
  get(id: string): Promise<UserEntity> {
    return this.baseUsers.get(id);
  }

  /**
   * Searchable list, for pickers that attach an existing person to something new
   * — the owner on business create, the client on a company. `USER_QUERY` already
   * searches name and email.
   */
  list(query: ListQueryInput) {
    return this.baseUsers.list(query);
  }

  async createPlatformOwner(
    input: TCreateUserData & { password: string },
  ): Promise<UserEntity> {

    const existing = await this.baseUsers.findByLevel(EUserLevels.PLATFORM_OWNER);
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

  async updateUser(
    userId: string,
    input: TUpdateUserData,
  ): Promise<UserEntity> {
    const user = await this.baseUsers.updateUser(userId, input);
    this.logger.log(`User updated: ${user.email}`);
    return user;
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

    return this.baseUsers.updatePassword(user.id, newPassword);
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
      getDefaultUserPreferences(level),
      "",
      manager,
    );
  }
}
