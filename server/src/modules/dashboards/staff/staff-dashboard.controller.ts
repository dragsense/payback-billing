import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type IStaffDashboardStats,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { StaffDashboardService } from "./staff-dashboard.service";

@ApiTags("Dashboards")
@Controller("dashboards/staff")
@RequireUserLevels(EUserLevels.STAFF)
export class StaffDashboardController {
  constructor(private readonly dashboard: StaffDashboardService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.DASHBOARDS,
    action: EPermissionAction.READ,
  })
  getStats(): Promise<IStaffDashboardStats> {
    return this.dashboard.getStats();
  }
}
