import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type {
  IAuthUser,
  IListStats,
  IMessageResponse,
  IPaginatedResponse,
  ITwoFactorStatus,
  TChangePasswordData,
  TOperatorTwoFactorData,
  TSetUserPasswordData,
  TUpdateUserData,
  TUserListQuery,
} from "@payback-billing/contracts";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  changePasswordSchema,
  operatorTwoFactorSchema,
  setUserPasswordSchema,
  updateUserSchema,
  userListQuerySchema,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../common/base";
import {
  CurrentUser,
  RequirePermissions,
  RequireUserLevels,
} from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { toAuthUser } from "../auth/types";
import { UsersService } from "./users.service";

@ApiTags("Users")
@ApiBearerAuth("access-token")
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /**
   * Searchable list for owner / user pickers. Before `:id` so the literal path
   * is not swallowed by the uuid route.
   */
  @Get()
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(userListQuerySchema)) query: TUserListQuery,
  ): Promise<IPaginatedResponse<IAuthUser>> {
    return this.users.list(query) as unknown as Promise<
      IPaginatedResponse<IAuthUser>
    >;
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(userListQuerySchema)) query: TUserListQuery,
  ): Promise<IListStats> {
    return this.users.stats(query);
  }

  @Get("me")
  async getMe(@CurrentUser() user: UserEntity): Promise<IAuthUser> {
    // With the caller's own permission names, like `/auth/me`.
    return toAuthUser(user, [], null, await this.users.permissionNames(user));
  }

  /** Owner / recipient panels on detail pages read one user by id. */
  @Get(":id")
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.READ,
  })
  async getOne(@Param("id", ParseUUIDPipe) id: string): Promise<IAuthUser> {
    return toAuthUser(await this.users.get(id));
  }

  /** Always the signed-in user — no id is taken from the request. */
  @Patch("me")
  async updateMe(
    @CurrentUser() user: UserEntity,
    // No `isActive`: a user cannot switch their own login off (or on).
    @Body(new ZodValidationPipe(updateUserSchema.omit({ isActive: true })))
    body: TUpdateUserData,
  ): Promise<IAuthUser> {
    const updated = await this.users.updateUser(user.id, body);
    return toAuthUser(updated);
  }

  @Patch("me/password")
  async changePassword(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: TChangePasswordData,
  ): Promise<IMessageResponse> {
    if (body.newPassword !== body.confirmPassword) {
      throw new BadRequestException("Passwords do not match");
    }
    await this.users.changePassword(user, body.currentPassword, body.newPassword);
    return { message: "Password updated" };
  }

  /**
   * Edit another user — a business's owner, a client's portal account.
   *
   * Last, after the `me` literals: Nest matches in declaration order, so a
   * `:id` route above them would swallow `me` and fail its uuid pipe.
   */
  @Patch(":id")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.UPDATE,
  })
  async updateOne(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: UserEntity,
    @Body(new ZodValidationPipe(updateUserSchema)) body: TUpdateUserData,
  ): Promise<IAuthUser> {
    await this.users.assertCanManage(actor, id);
    return toAuthUser(await this.users.updateUser(id, body));
  }

  /** One user's two-step methods, for an operator who looks after them. */
  @Get(":id/two-factor")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.READ,
  })
  async getTwoFactor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: UserEntity,
  ): Promise<ITwoFactorStatus> {
    await this.users.assertCanManage(actor, id);
    return this.users.getTwoFactor(id);
  }

  /**
   * Switch one of a user's two-step methods (email on/off, app off) — the same
   * as the business page does for its admin. Confirmed with the caller's own
   * password.
   */
  @Post(":id/two-factor")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.UPDATE,
  })
  async setTwoFactor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(operatorTwoFactorSchema))
    body: TOperatorTwoFactorData,
  ): Promise<ITwoFactorStatus> {
    await this.users.assertCanManage(user, id);
    return this.users.setTwoFactor(id, user, body);
  }

  /**
   * An operator sets any single user's login password — a client's portal
   * user, a staff account, or one of their own admins. Addressed by user id,
   * so it serves every account type.
   */
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @Post(":id/reset-password")
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.UPDATE,
  })
  async setPassword(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: UserEntity,
    @Body(new ZodValidationPipe(setUserPasswordSchema))
    body: TSetUserPasswordData,
  ): Promise<IMessageResponse> {
    await this.users.assertCanManage(actor, id);
    return this.users.setPassword(id, body.newPassword);
  }

  /** Soft delete + disable login. Refused for yourself, the platform owner, and owners of live records. */
  @Delete(":id")
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.DELETE,
  })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: UserEntity,
  ): Promise<IMessageResponse> {
    return this.users.remove(id, actor.id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.users.restore(id);
  }
}
