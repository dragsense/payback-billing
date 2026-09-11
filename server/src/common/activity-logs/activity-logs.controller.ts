import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  activityLogListQuerySchema,
  type IPaginatedResponse,
  type TActivityLogListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../auth";
import { ZodValidationPipe } from "../validation";
import { ActivityLogsService } from "./activity-logs.service";
import { ActivityLogRegistry } from "./activity-log.registry";
import { ActivityLogEntity } from "./entities";

@ApiTags("Activity logs")
@Controller("activity-logs")
@RequireUserLevels(
  EUserLevels.PLATFORM_OWNER,
  EUserLevels.ADMIN,
)
export class ActivityLogsController {
  constructor(private readonly activityLogs: ActivityLogsService) {}

  @Get("registry")
  @RequirePermissions({
    resource: EResource.ACTIVITY_LOGS,
    action: EPermissionAction.READ,
  })
  registry() {
    return {
      enabled: this.activityLogs.isGloballyEnabled(),
      rules: ActivityLogRegistry.list(),
    };
  }

  @Get()
  @RequirePermissions({
    resource: EResource.ACTIVITY_LOGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(activityLogListQuerySchema))
    query: TActivityLogListQuery,
  ): Promise<IPaginatedResponse<ActivityLogEntity>> {
    return this.activityLogs.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.ACTIVITY_LOGS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ActivityLogEntity> {
    return this.activityLogs.get(id);
  }
}
