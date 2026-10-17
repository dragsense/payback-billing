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
  TChangePasswordData,
  TSetUserPasswordData,
  TUpdateUserData,
  TUserListQuery,
} from "@payback-billing/contracts";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  changePasswordSchema,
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
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.USERS,
    action: EPermissionAction.UPDATE,
  })
  async updateOne(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: TUpdateUserData,
  ): Promise<IAuthUser> {
    return toAuthUser(await this.users.updateUser(id, body));
  }

  /**
   * An operator sets any single user's login password — a client's portal
   * user, a staff account, or one of their own admins. Addressed by user id,
   * so it serves every account type.
   */
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @Post(":id/reset-password")
  setPassword(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setUserPasswordSchema))
    body: TSetUserPasswordData,
  ): Promise<IMessageResponse> {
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
