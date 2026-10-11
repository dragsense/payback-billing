import { Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EPermissionAction,
  EResource,
  activityLogListQuerySchema,
  filtersFromListSchema,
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
  restrictedFields: ["createdBy.password", "createdBy.passwordHistory"],
  searchable: [
    "description",
    "endpoint",
    "errorMessage",
    "createdBy.email",
    "createdBy.fullName",
  ],
  sortable: ["createdAt", "updatedAt", "statusCode", "type", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(activityLogListQuerySchema),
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
    await this.permissions.ensureResource(EResource.ACTIVITY_LOGS, {
      actions: [EPermissionAction.READ, EPermissionAction.MANAGE],
    });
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
        businessId: RequestContext.get("businessId") ?? undefined,
        module: input.module,
      },
    });
  }

  async get(id: string): Promise<ActivityLogEntity> {
    const row = await this.entity.get(id, { _relations: ["createdBy"] });
    if (!row) throw new NotFoundException("Activity log not found");
    return row;
  }

  list(
    query: TActivityLogListQuery,
  ): Promise<IPaginatedResponse<ActivityLogEntity>> {
    return this.entity.list({
      ...query,
      _relations: query._relations ?? ["createdBy"],
    });
  }
}
