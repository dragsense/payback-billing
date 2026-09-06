import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EPermissionAction,
  EResource,
  type IPaginatedResponse,
  type TActivityLogListQuery,
  type TCreateActivityLogData,
} from "@payback-billing/contracts";
import type { ActivityLogsConfig } from "../../config";
import { PermissionsService } from "../roles";
import { RequestContext } from "../context";
import {
  EntityService,
  type IBoundEntityService,
} from "../database";
import type { EntityQueryConfig } from "../query";
import { ActivityLogRegistry } from "./activity-log.registry";
import { ActivityLogEntity } from "./entities";

export const ACTIVITY_LOG_QUERY: EntityQueryConfig = {
  alias: "log",
  searchable: ["description", "endpoint", "errorMessage"],
  sortable: ["createdAt", "updatedAt", "statusCode", "type", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    type: { type: "eq", column: "type" },
    status: { type: "eq", column: "status" },
  },
};

@Injectable()
export class ActivityLogsService implements OnModuleInit {
  private readonly entity: IBoundEntityService<ActivityLogEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly config: ConfigService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      ActivityLogEntity,
      ACTIVITY_LOG_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.ACTIVITY_LOGS, [
      EPermissionAction.READ,
      EPermissionAction.MANAGE,
    ]);
  }

  isGloballyEnabled(): boolean {
    return (
      this.config.getOrThrow<ActivityLogsConfig>("activityLogs").enabled ===
      true
    );
  }

  shouldLog(endpoint: string, method: string): boolean {
    if (!this.isGloballyEnabled()) return false;
    return ActivityLogRegistry.matches(endpoint, method);
  }

  async createActivityLog(
    input: TCreateActivityLogData,
  ): Promise<ActivityLogEntity | null> {
    if (!this.shouldLog(input.endpoint ?? "", input.method ?? "")) {
      return null;
    }

    return this.entity.create({
      description: input.description,
      type: input.type,
      status: input.status,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      endpoint: input.endpoint,
      method: input.method,
      statusCode: input.statusCode,
      errorMessage: input.errorMessage,
      metadata: {
        ...(input.metadata ?? {}),
        userId: RequestContext.get("userId") ?? undefined,
        businessId: RequestContext.get("businessId") ?? undefined,
        module: input.module,
      },
    });
  }

  list(
    query: TActivityLogListQuery,
  ): Promise<IPaginatedResponse<ActivityLogEntity>> {
    return this.entity.list(query);
  }
}
