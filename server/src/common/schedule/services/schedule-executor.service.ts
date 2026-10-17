import {
  forwardRef,
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bull";
import type { Queue } from "bull";
import { DateTime } from "luxon";
import { IsNull, Not } from "typeorm";
import { BUSINESS_QUERY, BusinessEntity } from "../../base/business";
import { RequestContext } from "../../context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../database";
import { ScheduleEntity } from "../entities";
import { ScheduleService } from "../schedule.service";

@Injectable()
export class ScheduleExecutorService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ScheduleExecutorService.name);
  private readonly businesses: IBoundEntityService<BusinessEntity>;

  constructor(
    private readonly entityService: EntityService,
    @Inject(forwardRef(() => ScheduleService))
    private readonly scheduleService: ScheduleService,
    @InjectQueue("schedule") private readonly scheduleQueue: Queue,
  ) {
    this.businesses = this.entityService.bind(BusinessEntity, BUSINESS_QUERY);
  }

  /** Queue what is due on start too, so a restart past midnight loses no runs. */
  async onApplicationBootstrap() {
    try {
      await this.setupDailySchedules();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Startup schedule setup failed: ${msg}`);
    }
  }

  /** Midnight: load today's active schedules into Bull (main + tenants). */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async setupDailySchedules() {
    this.logger.log("Setting up schedules for today…");
    await this.cleanupPreviousSchedules();
    await this.setupSchedulesForTenant(null);

    const tenants = await this.businesses.getRepository().find({
      where: { tenantId: Not(IsNull()), deletedAt: IsNull() },
      select: ["id", "tenantId"],
    });

    for (const business of tenants) {
      if (business.tenantId) {
        await this.setupSchedulesForTenant(business.tenantId);
      }
    }
    this.logger.log("Daily schedule setup complete");
  }

  private async setupSchedulesForTenant(
    tenantId: string | null): Promise<void> {
    await RequestContext.run(async () => {
      if (tenantId) RequestContext.set("tenantId", tenantId);
      try {
        const today = await this.scheduleService.getTodaysSchedules();
        for (const schedule of today) {
          await this.setupSchedule(schedule);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed schedules for ${tenantId ?? "main"}: ${msg}`);
      }
    });
  }

  /**
   * Drop finished jobs only. Waiting / delayed ones are runs whose schedule has
   * already been advanced — removing them would lose those runs.
   */
  private async cleanupPreviousSchedules(): Promise<void> {
    try {
      await Promise.all([
        this.scheduleQueue.clean(0, "completed"),
        this.scheduleQueue.clean(0, "failed"),
      ]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Cleanup failed: ${msg}`);
    }
  }

  /** Queue the schedule if it is due today or overdue, in its own timezone. */
  async setupSchedule(schedule: ScheduleEntity): Promise<void> {
    try {
      const zone = schedule.timezone || "UTC";
      const today = DateTime.now().setZone(zone).startOf("day");
      const runDay = DateTime.fromJSDate(new Date(schedule.nextRunDate))
        .setZone(zone)
        .startOf("day");
      if (runDay <= today) {
        await this.scheduleJob(schedule);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Setup ${schedule.title} failed: ${msg}`);
    }
  }

  private async scheduleJob(schedule: ScheduleEntity): Promise<void> {
    const timeOfDay = schedule.timeOfDay || "00:00";
    const [startHour, startMinute] = timeOfDay.split(":").map(Number);
    const startTime = new Date();
    startTime.setHours(startHour, startMinute, 0, 0);

    // One job per schedule per day: a restart or a second setup call for the
    // same day finds it and neither queues a duplicate nor advances again.
    const day = DateTime.now().setZone(schedule.timezone || "UTC").toISODate();
    const jobId = `${schedule.id}:${day}:${timeOfDay}`;
    if (await this.scheduleQueue.getJob(jobId)) return;

    const jobOptions: {
      jobId: string;
      delay: number;
      removeOnFail: number;
      attempts: number;
      repeat?: { every: number; until: Date };
    } = {
      jobId,
      delay: Math.max(0, startTime.getTime() - Date.now()),
      removeOnFail: schedule.retryOnFailure ? 50 : 0,
      attempts: schedule.retryOnFailure ? schedule.maxRetries : 1,
    };

    if (schedule.interval) {
      const endTimeStr = schedule.endTime || "23:59";
      const [endHour, endMinute] = endTimeStr.split(":").map(Number);
      const endTime = new Date();
      endTime.setHours(endHour, endMinute, 0, 0);
      if (endTime <= new Date()) endTime.setDate(endTime.getDate() + 1);
      jobOptions.repeat = {
        every: schedule.interval * 60 * 1000,
        until: endTime,
      };
    }

    const job = await this.scheduleQueue.add(
      schedule.action,
      {
        ...(schedule.data ?? {}),
        date: schedule.nextRunDate,
        action: schedule.action,
        scheduleId: schedule.id,
        isRepeating: Boolean(schedule.interval),
        entityId: schedule.entityId,
        tenantId: schedule.tenantId,
        timezone: schedule.timezone,
      },
      jobOptions);
    // Advance now rather than after the run, so a failed run cannot leave the
    // schedule stuck on a past date (failures are kept in execution history).
    await this.scheduleService.executeAndUpdateNext(schedule.id);

    this.logger.log(
      `Queued ${schedule.title} → job ${job.id} (${timeOfDay})`);
  }
}
