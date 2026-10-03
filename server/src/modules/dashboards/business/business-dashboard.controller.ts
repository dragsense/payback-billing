import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { BusinessDashboardService } from "./business-dashboard.service";

@ApiTags("Dashboards")
@Controller("dashboards/business")
@RequireUserLevels(EUserLevels.SUPER_ADMIN, EUserLevels.ADMIN)
export class BusinessDashboardController {
  constructor(private readonly dashboard: BusinessDashboardService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.DASHBOARDS,
    action: EPermissionAction.READ,
  })
  getStats(): Promise<IBusinessDashboardStats> {
    return this.dashboard.getStats();
  }
}
