import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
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

export const schedulesOpsCore = {
  listSchedules: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 30 },
    queryKey: scheduleKeys.list,
    invalidateKey: scheduleKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      schedulesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 30),
      }),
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
