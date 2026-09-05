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

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSchedules");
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
