import { Column, Entity } from "typeorm";
import {
  EDayOfWeek,
  EIntervalUnit,
  EScheduleFrequency,
  EScheduleStatus,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../entities";

@Entity("schedules")
export class ScheduleEntity extends GeneralBaseEntity {
  @Column({ default: "Schedule" })
  title?: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ nullable: true })
  entityId?: string;

  @Column({ nullable: true })
  action!: string;

  @Column({ type: "jsonb", nullable: true })
  data?: Record<string, unknown>;

  @Column({
    type: "enum",
    enum: EScheduleFrequency,
    default: EScheduleFrequency.ONCE,
  })
  frequency!: EScheduleFrequency;

  @Column({ type: "date" })
  startDate!: Date;

  @Column({ type: "date", nullable: true })
  endDate?: Date;

  @Column({ nullable: true })
  timeOfDay?: string;

  @Column({ nullable: true })
  endTime?: string;

  @Column({ type: "int", nullable: true })
  intervalValue?: number;

  @Column({ type: "varchar", nullable: true })
  intervalUnit?: EIntervalUnit;

  @Column({ type: "int", nullable: true })
  interval?: number;

  @Column({ nullable: true, default: "UTC" })
  timezone?: string;

  @Column({ nullable: true })
  cronExpression?: string;

  @Column({ type: "int", array: true, nullable: true })
  weekDays?: EDayOfWeek[];

  @Column({ type: "int", array: true, nullable: true })
  monthDays?: number[];

  @Column({ type: "int", array: true, nullable: true })
  months?: number[];

  @Column({
    type: "enum",
    enum: EScheduleStatus,
    default: EScheduleStatus.ACTIVE,
  })
  status!: EScheduleStatus;

  @Column({ type: "timestamptz" })
  nextRunDate!: Date;

  @Column({ type: "timestamptz", nullable: true })
  lastRunAt?: Date;

  @Column({ type: "int", default: 0 })
  executionCount!: number;

  @Column({ type: "int", default: 0 })
  successCount!: number;

  @Column({ type: "int", default: 0 })
  failureCount!: number;

  @Column({ nullable: true })
  lastExecutionStatus?: string;

  @Column({ type: "text", nullable: true })
  lastErrorMessage?: string;

  @Column({ type: "jsonb", nullable: true })
  executionHistory?: Array<{
    executedAt: Date;
    status: "success" | "failed";
    errorMessage?: string;
  }>;

  @Column({ type: "boolean", default: true })
  retryOnFailure!: boolean;

  @Column({ type: "int", default: 1 })
  maxRetries!: number;

  @Column({ type: "int", default: 0 })
  currentRetries!: number;

  @Column({ type: "int", default: 15 })
  retryDelayMinutes!: number;
}
