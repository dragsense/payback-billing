import {
  EDayOfWeek,
  EScheduleFrequency,
} from "@payback-billing/contracts";

/** Frequency inputs for ScheduleUtils.generateCronExpression. */
export type FrequencyConfig = {
  frequency: EScheduleFrequency;
  weekDays?: EDayOfWeek[];
  monthDays?: number[];
  months?: number[];
};
