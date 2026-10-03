import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type IOwnerDashboardStats,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { OwnerDashboardService } from "./owner-dashboard.service";

@ApiTags("Dashboards")
@Controller("dashboards/owner")
@RequireUserLevels(EUserLevels.SUPER_ADMIN)
export class OwnerDashboardController {
  constructor(private readonly dashboard: OwnerDashboardService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.DASHBOARDS,
    action: EPermissionAction.READ,
  })
  getStats(): Promise<IOwnerDashboardStats> {
    return this.dashboard.getStats();
  }
}
