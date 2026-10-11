import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  scheduleListQuerySchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TScheduleListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../auth";
import { ZodValidationPipe } from "../validation";
import { ScheduleEntity } from "./entities";
import { ScheduleService } from "./schedule.service";

/**
 * Schedules are created only by the system (actions / domain listeners).
 * Frontend may list/get and cancel — no create, edit, or delete.
 */
@ApiTags("Schedules")
@Controller("schedules")
@RequireUserLevels(
  EUserLevels.PLATFORM_OWNER,
  EUserLevels.SUPER_ADMIN,
  EUserLevels.ADMIN,
)
export class ScheduleController {
  constructor(private readonly schedules: ScheduleService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.SCHEDULES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(scheduleListQuerySchema))
    query: TScheduleListQuery,
  ): Promise<IPaginatedResponse<ScheduleEntity>> {
    return this.schedules.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.SCHEDULES,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(scheduleListQuerySchema))
    query: TScheduleListQuery,
  ): Promise<IListStats> {
    return this.schedules.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.SCHEDULES,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ScheduleEntity> {
    return this.schedules.get(id);
  }

  @Patch(":id/cancel")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.SCHEDULES,
    action: EPermissionAction.UPDATE,
  })
  async cancel(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    await this.schedules.cancel(id);
    return { message: "Schedule cancelled" };
  }
}
