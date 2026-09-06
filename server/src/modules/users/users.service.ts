import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import {
  DEFAULT_USER_PREFERENCES,
  EResource,
  EUserLevels,
  type TCreateBusinessOwnerUserData,
  type TCreateClientUserData,
  type TCreatePlatformOwnerData,
  type TCreateStaffUserData,
} from "@payback-billing/contracts";
import {
  BaseSettingsService,
  BaseUsersService,
  PermissionsService,
  UserEntity,
} from "../../common/base";
import { generateStrongPassword } from "./generate-strong-password";
import { defaultPrivilegePermissionsForLevel } from "./user-level-permissions";

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly baseUsers: BaseUsersService,
    private readonly permissions: PermissionsService,
    private readonly settings: BaseSettingsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.USERS);
  }

  findById(id: string): Promise<UserEntity | null> {
    return this.baseUsers.findById(id);
  }

  findByEmail(
    email: string,
    opts?: { withPassword?: boolean },
  ): Promise<UserEntity | null> {
    return this.baseUsers.findByEmail(email, opts);
  }

  findByLevel(level: number): Promise<UserEntity | null> {
    return this.baseUsers.findByLevel(level);
  }

  attachToTenant(id: string, tenantId: string): Promise<UserEntity | null> {
    return this.baseUsers.attachToTenant(id, tenantId);
  }

  async createPlatformOwner(
    input: TCreatePlatformOwnerData,
  ): Promise<UserEntity> {
    const user = await this.baseUsers.createPlatformOwner(input, {
      afterCreate: (created, manager) => this.afterCreateUser(created, manager),
    });
    this.logger.log(`Platform owner created: ${user.email}`);
    return user;
  }

  /**
   * Creates business owner with a generated password (Payback-style).
   * Returns plain password once for email / credential modal.
   */
  async createBusinessOwner(
    input: TCreateBusinessOwnerUserData,
    tenantId: string,
    manager?: EntityManager,
  ): Promise<{ user: UserEntity; password: string }> {
    const password = generateStrongPassword(12);
    const user = await this.baseUsers.createBusinessOwner(
      { ...input, password },
      tenantId,
      {
        afterCreate: (created, mgr) => this.afterCreateUser(created, mgr),
      },
      manager,
    );
    this.logger.log(`Business owner created: ${user.email}`);
    return { user, password };
  }

  async updateBusinessOwner(
    userId: string,
    input: Partial<TCreateBusinessOwnerUserData>,
  ): Promise<UserEntity> {
    const user = await this.baseUsers.updateBusinessOwner(userId, input);
    this.logger.log(`Business owner updated: ${user.email}`);
    return user;
  }

  /**
   * Creates client portal account with a generated password (Payback-style).
   * Attaches to the calling business's existing tenant.
   */
  async createClientUser(
    input: TCreateClientUserData,
    tenantId: string,
    manager?: EntityManager,
  ): Promise<{ user: UserEntity; password: string }> {
    const password = generateStrongPassword(12);
    const user = await this.baseUsers.createClientUser(
      { ...input, password },
      tenantId,
      {
        afterCreate: (created, mgr) => this.afterCreateUser(created, mgr),
      },
      manager,
    );
    this.logger.log(`Client created: ${user.email}`);
    return { user, password };
  }

  async updateClientUser(
    userId: string,
    input: Partial<TCreateClientUserData>,
  ): Promise<UserEntity> {
    const user = await this.baseUsers.updateClientUser(userId, input);
    this.logger.log(`Client updated: ${user.email}`);
    return user;
  }

  /**
   * Creates staff portal account with a generated password (Payback-style).
   * Attaches to the calling business's existing tenant.
   */
  async createStaffUser(
    input: TCreateStaffUserData,
    tenantId: string,
    manager?: EntityManager,
  ): Promise<{ user: UserEntity; password: string }> {
    const password = generateStrongPassword(12);
    const user = await this.baseUsers.createStaffUser(
      { ...input, password },
      tenantId,
      {
        afterCreate: (created, mgr) => this.afterCreateUser(created, mgr),
      },
      manager,
    );
    this.logger.log(`Staff created: ${user.email}`);
    return { user, password };
  }

  async updateStaffUser(
    userId: string,
    input: Partial<TCreateStaffUserData>,
  ): Promise<UserEntity> {
    const user = await this.baseUsers.updateStaffUser(userId, input);
    this.logger.log(`Staff updated: ${user.email}`);
    return user;
  }

  updateMe(
    userId: string,
    input: Partial<TCreateBusinessOwnerUserData>,
  ): Promise<UserEntity> {
    return this.updateBusinessOwner(userId, input);
  }

  changePassword(userId: string, password: string): Promise<UserEntity> {
    return this.baseUsers.updatePassword(userId, password);
  }

  findPlatformOwner(): Promise<UserEntity | null> {
    return this.findByLevel(EUserLevels.PLATFORM_OWNER);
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
      { ...DEFAULT_USER_PREFERENCES },
      "",
      manager,
    );
  }
}
