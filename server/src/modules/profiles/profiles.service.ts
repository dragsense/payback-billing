import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IProfile,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { EntityService, type IBoundEntityService } from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ProfileEntity } from "./entities";

export const PROFILE_QUERY: EntityQueryConfig = {
  alias: "profile",
  restrictedFields: ["user.password"],
  searchable: ["phoneNumber", "city", "state", "country"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

/**
 * A user's personal details. There is no create endpoint: the row is made on
 * demand by `ensureForUser`, so every account has a profile the first time
 * anyone looks at it and none need backfilling.
 */
@Injectable()
export class ProfilesService implements OnModuleInit {
  private readonly entity: IBoundEntityService<ProfileEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(ProfileEntity, PROFILE_QUERY);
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
  async ensureForUser(
    userId: string,
    tenantId: string | null = null,
  ): Promise<IProfile> {
    const repo = this.entity.getRepository();
    const existing = await repo.findOne({
      where: { userId, deletedAt: IsNull() },
    });
    if (existing) return existing as unknown as IProfile;

    return repo.save(
      repo.create({ userId, tenantId }),
    ) as unknown as Promise<IProfile>;
  }

  /**
   * Patch a user's profile, addressed by user id rather than profile id — the
   * caller always knows the account (it is either their own, or the one whose
   * detail page they are on) and never the profile row.
   */
  async updateForUser(
    userId: string,
    input: TUpdateProfileData,
    tenantId: string | null = null,
  ): Promise<IProfile> {
    const profile = await this.ensureForUser(userId, tenantId);
    const repo = this.entity.getRepository();
    await repo.update(profile.id, input);
    return this.ensureForUser(userId, tenantId);
  }
}
