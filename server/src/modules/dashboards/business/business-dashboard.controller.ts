import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  businessDashboardQuerySchema,
  type IBusinessDashboardStats,
  type TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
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
  getStats(
    @Query(new ZodValidationPipe(businessDashboardQuerySchema))
    query: TBusinessDashboardQuery,
  ): Promise<IBusinessDashboardStats> {
    return this.dashboard.getStats(query);
  }
}
