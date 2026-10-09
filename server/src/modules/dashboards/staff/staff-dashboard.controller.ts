import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  businessDashboardQuerySchema,
  type IStaffDashboardStats,
  type TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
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
  getStats(
    @Query(new ZodValidationPipe(businessDashboardQuerySchema))
    query: TBusinessDashboardQuery,
  ): Promise<IStaffDashboardStats> {
    return this.dashboard.getStats(query);
  }
}
