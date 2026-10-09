import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  permissionListQuerySchema,
  setBusinessPermissionAccessSchema,
  type IBusinessPermission,
  type IMessageResponse,
  type TPermissionListQuery,
  type TSetBusinessPermissionAccessData,
} from "@payback-billing/contracts";
// Direct file import — `common/auth` itself imports `common/roles`.
import {
  RequirePermissions,
  RequireUserLevels,
} from "../auth/decorators/auth.decorators";
import { ZodValidationPipe } from "../validation";
import { BusinessPermissionsService } from "./business-permissions.service";

/** Which catalog permissions businesses are offered — platform owner only. */
@ApiTags("Business permissions")
@ApiBearerAuth("access-token")
@RequireUserLevels(EUserLevels.PLATFORM_OWNER)
@Controller("business-permissions")
export class BusinessPermissionsController {
  constructor(private readonly businessPermissions: BusinessPermissionsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(permissionListQuerySchema))
    query: TPermissionListQuery,
  ): Promise<IBusinessPermission[]> {
    return this.businessPermissions.list(query);
  }

  @Patch()
  @RequirePermissions({
    resource: EResource.ROLES,
    action: EPermissionAction.UPDATE,
  })
  setAllowed(
    @Body(new ZodValidationPipe(setBusinessPermissionAccessSchema))
    body: TSetBusinessPermissionAccessData,
  ): Promise<IMessageResponse> {
    return this.businessPermissions.setAllowed(body);
  }
}
