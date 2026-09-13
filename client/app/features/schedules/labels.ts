import {
  EScheduleStatus,
  type ISchedule,
  type TScheduleTarget,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

export const SCHEDULE_STATUS_KEYS: Partial<
  Record<EScheduleStatus, TranslationKey>
> = {
  [EScheduleStatus.ACTIVE]: "schedules.status.active",
  [EScheduleStatus.PAUSED]: "schedules.status.paused",
  [EScheduleStatus.COMPLETED]: "schedules.status.completed",
  [EScheduleStatus.FAILED]: "schedules.status.failed",
  [EScheduleStatus.CANCELLED]: "schedules.status.cancelled",
};

/**
 * Who the run is for, by name. The creating service writes these into the
 * schedule's `data` (see `scheduleTargetSchema`), so neither the list nor the
 * detail modal has to resolve a business, client or plan itself.
 */
export function scheduleTarget(schedule: ISchedule): {
  type: TScheduleTarget["targetType"];
  name?: string;
  subscription?: string;
} {
  const data = (schedule.data ?? {}) as TScheduleTarget;
  return {
    type: data.targetType,
    name: data.targetName?.trim() || undefined,
    subscription: data.subscriptionName?.trim() || undefined,
  };
}
