import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  EUserLevels,
  type IProfile,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService, UserEntity } from "../../common/base";
import { USER_QUERY } from "../../common/base/users";
import { EntityService, type IBoundEntityService } from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ProfileEntity } from "./entities";

export const PROFILE_QUERY: EntityQueryConfig = {
  alias: "profile",
  restrictedFields: ["user.password"],
  searchable: ["phoneNumber", "city", "state", "country"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  // A business owner or client reaches only their own profile.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN || userLevel === EUserLevels.CLIENT
      ? { type: "eq", column: "userId", value: userId ?? null }
      : [],
};

/**
 * A user's personal details. There is no create endpoint: the row is made on
 * demand by `ensureForUser`, so every account has a profile the first time
 * anyone looks at it and none need backfilling.
 */
@Injectable()
export class ProfilesService implements OnModuleInit {
  private readonly entity: IBoundEntityService<ProfileEntity>;
  /** Same reach as the users endpoints — tenant, and self for owner/client. */
  private readonly users: IBoundEntityService<UserEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(ProfileEntity, PROFILE_QUERY);
    this.users = this.entityService.bind(UserEntity, USER_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PROFILES);
    ActivityLogRegistry.register({
      module: "profiles",
      endpoints: ["/api/profiles"],
      methods: ["PATCH"],
    });
  }

  /** The user's profile, creating the empty row the first time it is asked for. */
  async ensureForUser(userId: string): Promise<IProfile> {
    // 404 unless the caller may reach this user — before a row is made for it.
    await this.users.require(userId);
    const existing = await this.entity.get({ userId });
    if (existing) return existing as unknown as IProfile;
    return this.entity.create({ userId }) as unknown as Promise<IProfile>;
  }

  /**
   * Patch a user's profile, addressed by user id rather than profile id — the
   * caller always knows the account (it is either their own, or the one whose
   * detail page they are on) and never the profile row.
   */
  async updateForUser(
    userId: string,
    input: TUpdateProfileData,
  ): Promise<IProfile> {
    const profile = await this.ensureForUser(userId);
    await this.entity.update(profile.id, input);
    return this.ensureForUser(userId);
  }
}
