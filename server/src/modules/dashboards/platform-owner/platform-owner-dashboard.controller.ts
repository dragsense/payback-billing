import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  platformOwnerDashboardQuerySchema,
  type IPlatformOwnerDashboardStats,
  type TPlatformOwnerDashboardQuery,
} from "@payback-billing/contracts";
import {
  RequirePermissions,
  RequireUserLevels,
} from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { PlatformOwnerDashboardService } from "./platform-owner-dashboard.service";

@ApiTags("Dashboards")
@Controller("dashboards/platform-owner")
@RequireUserLevels(EUserLevels.PLATFORM_OWNER)
export class PlatformOwnerDashboardController {
  constructor(private readonly dashboard: PlatformOwnerDashboardService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.DASHBOARDS,
    action: EPermissionAction.READ,
  })
  getStats(
    @Query(new ZodValidationPipe(platformOwnerDashboardQuerySchema))
    query: TPlatformOwnerDashboardQuery,
  ): Promise<IPlatformOwnerDashboardStats> {
    return this.dashboard.getStats(query);
  }
}
