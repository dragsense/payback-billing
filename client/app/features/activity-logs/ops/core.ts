import type { EActivityStatus, EActivityType } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { activityLogsService } from "../api";
import { ActivityLogsList } from "../list/activity-logs-list";
import { activityLogKeys } from "../query-keys";

export const activityLogsOpsCore = {
  listActivityLogs: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 30 },
    queryKey: activityLogKeys.list,
    invalidateKey: activityLogKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      activityLogsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 30),
        search:
          typeof params.search === "string" ? params.search : undefined,
        type:
          typeof params.type === "string"
            ? (params.type as EActivityType)
            : undefined,
        status:
          typeof params.status === "string"
            ? (params.status as EActivityStatus)
            : undefined,
      }),
    component: ActivityLogsList,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
