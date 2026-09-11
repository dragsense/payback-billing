import {
  EPermissionAction,
  EResource,
  type EActivityStatus,
  type EActivityType,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { activityLogsService } from "../api";
import { ActivityLogsList } from "../list/activity-logs-list";
import { activityLogKeys } from "../query-keys";
import { ActivityLogDetailModal } from "../view/activity-log-detail-modal";

/** `open({ id })` payload for `getActivityLog`. */
const payloadId = (payload: unknown) =>
  payload && typeof payload === "object" && "id" in payload
    ? String((payload as { id: unknown }).id)
    : "";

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
  /** `GET /activity-logs/:id` — opened with `open({ id })`; idle while closed. */
  getActivityLog: {
    kind: "query" as const,
    permission: {
      resource: EResource.ACTIVITY_LOGS,
      action: EPermissionAction.READ,
    },
    queryKey: (_params: Record<string, unknown>, payload?: unknown) =>
      activityLogKeys.detail(payloadId(payload)),
    invalidateKey: activityLogKeys.details(),
    fetch: (_params: Record<string, unknown>, payload?: unknown) => {
      const id = payloadId(payload);
      return id ? activityLogsService.getOne(id) : Promise.resolve(null);
    },
    component: ActivityLogDetailModal,
    auto: true,
  },
} satisfies Record<string, OpConfig>;
