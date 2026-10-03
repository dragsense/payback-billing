import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type IClientDashboardStats,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { ClientDashboardService } from "./client-dashboard.service";

@ApiTags("Dashboards")
@Controller("dashboards/client")
@RequireUserLevels(EUserLevels.CLIENT)
export class ClientDashboardController {
  constructor(private readonly dashboard: ClientDashboardService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.DASHBOARDS,
    action: EPermissionAction.READ,
  })
  getStats(): Promise<IClientDashboardStats> {
    return this.dashboard.getStats();
  }
}
