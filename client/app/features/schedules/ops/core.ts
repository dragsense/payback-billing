import { opT } from "~/locales";
import {
  Ban,
  CalendarClock,
  CircleCheck,
  CirclePlay,
  CircleX,
} from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { schedulesService } from "../api";
import { SchedulesList } from "../list/schedules-list";
import { scheduleKeys } from "../query-keys";
import { ScheduleDetailModal } from "../view/schedule-detail-modal";

/** `open({ id })` payload for `getSchedule`. */
const payloadId = (payload: unknown) =>
  payload && typeof payload === "object" && "id" in payload
    ? String((payload as { id: unknown }).id)
    : "";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSchedules");
  refetchOp(ops, "getSchedule");
  invalidateQueriesKey(scheduleKeys.lists());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 30),
  ...pickDefined(params, [
    "search",
    "status",
    "frequency",
    "nextRunDate",
    "lastRunAt",
  ]),
});

export const schedulesOpsCore = {
  listSchedules: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 30 },
    queryKey: scheduleKeys.list,
    invalidateKey: scheduleKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      schedulesService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        schedulesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.schedules", icon: CalendarClock },
        { key: "active", label: "listStats.active", icon: CirclePlay },
        { key: "completed", label: "listStats.completed", icon: CircleCheck },
        { key: "failed", label: "listStats.failed", icon: CircleX },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: SchedulesList,
    auto: false,
  },
  /**
   * `GET /schedules/:id` — opened with `open({ id })`, idle while closed.
   * Runs come back on the schedule itself (`executionHistory`), so the modal
   * needs no second op.
   */
  getSchedule: {
    kind: "query" as const,
    queryKey: (_params: Record<string, unknown>, payload?: unknown) =>
      scheduleKeys.detail(payloadId(payload)),
    invalidateKey: scheduleKeys.all,
    fetch: (_params: Record<string, unknown>, payload?: unknown) => {
      const id = payloadId(payload);
      return id ? schedulesService.getById(id) : Promise.resolve(null);
    },
    component: ScheduleDetailModal,
    auto: true,
  },
  cancelSchedule: {
    kind: "mutation" as const,
    confirm: {
      title: () => opT("schedules.cancelConfirm.title"),
      description: () => opT("schedules.cancelConfirm.description"),
      confirmLabel: () => opT("schedules.cancelConfirm.confirmLabel"),
      tone: "destructive" as const,
    },
    mutate: (vars: unknown) => schedulesService.cancel(String(vars)),
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
