import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  createRoleSchema,
  permissionListQuerySchema,
  querySchema,
  roleListQuerySchema,
  updateRoleSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPermission,
  type IRole,
  type TCreateRoleData,
  type TCreateRoleResponse,
  type TPermissionListQuery,
  type TQuery,
  type TRoleListQuery,
  type TUpdateRoleData,
} from "@payback-billing/contracts";
// Direct file import — `common/auth` itself imports `common/roles`.
import {
  CurrentUser,
  RequireFeatures,
  RequirePermissions,
} from "../auth/decorators/auth.decorators";
import type { UserEntity } from "../base";
import { ZodValidationPipe } from "../validation";
import { RolesService } from "./roles.service";

@ApiTags("Roles & Permissions")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.ROLES)
@Controller("roles")
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(roleListQuerySchema))
    query: TRoleListQuery,
  ): Promise<IPaginatedResponse<IRole>> {
    return this.roles.list(query);
  }

  /** Grantable catalog for role / staff pickers — declared before `:id`. */
  @Get("permissions")
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.READ,
  })
  listPermissions(
    @CurrentUser() user: UserEntity,
    @Query(new ZodValidationPipe(permissionListQuerySchema))
    query: TPermissionListQuery,
  ): Promise<IPermission[]> {
    return this.roles.listPermissions(user, query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery,
  ): Promise<IRole> {
    return this.roles.get(id, query._relations);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.CREATE,
  })
  create(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(createRoleSchema))
    body: TCreateRoleData,
  ): Promise<TCreateRoleResponse> {
    return this.roles.create(user, body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.UPDATE,
  })
  update(
    @CurrentUser() user: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateRoleSchema))
    body: TUpdateRoleData,
  ): Promise<IMessageResponse> {
    return this.roles.update(user, id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.roles.remove(id);
  }
}
