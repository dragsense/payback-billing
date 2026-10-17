import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  updateProfileSchema,
  type IProfile,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../common/base";
import {
  CurrentUser,
  RequirePermissions,
  RequireUserLevels,
} from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ProfilesService } from "./profiles.service";

/**
 * Two pairs of routes over the same fields:
 *
 * - `/me` — anyone editing their own details, no permission needed beyond
 *   being signed in. A business owner, a staff member and a client's portal
 *   user all use this one.
 * - `/user/:userId` — an admin or the platform owner editing someone else's,
 *   gated on the `profiles` resource.
 */
@ApiTags("Profiles")
@ApiBearerAuth("access-token")
@Controller("profiles")
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get("me")
  getMine(@CurrentUser() user: UserEntity): Promise<IProfile> {
    return this.profiles.ensureForUser(user.id);
  }

  @Patch("me")
  updateMine(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: TUpdateProfileData,
  ): Promise<IProfile> {
    return this.profiles.updateForUser(user.id, body);
  }

  /** Owner / client: only their own (checked in the service). */
  @Get("user/:userId")
  @RequirePermissions({
    resource: EResource.PROFILES,
    action: EPermissionAction.READ,
  })
  getForUser(
    @Param("userId", ParseUUIDPipe) userId: string,
  ): Promise<IProfile> {
    return this.profiles.ensureForUser(userId);
  }

  @Patch("user/:userId")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.PROFILES,
    action: EPermissionAction.UPDATE,
  })
  updateForUser(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: TUpdateProfileData,
  ): Promise<IProfile> {
    return this.profiles.updateForUser(userId, body);
  }
}
