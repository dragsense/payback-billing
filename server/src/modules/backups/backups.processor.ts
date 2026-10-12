import { OnQueueFailed, Process, Processor } from "@nestjs/bull";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import type { Job } from "bull";
import { RequestContext } from "../../common/context";
import {
  BACKUP_QUEUE,
  BackupsService,
  CREATE_BACKUP_JOB,
  type TBackupJob,
} from "./backups.service";

/**
 * Builds a queued backup as the user who asked for it — the tenant scopes
 * every query, and the person's grants decide what they may see in it — and
 * runs the nightly clean-up of backups past their week.
 */
@Processor(BACKUP_QUEUE)
@Injectable()
export class BackupsProcessor {
  private readonly logger = new Logger(BackupsProcessor.name);

  constructor(private readonly backups: BackupsService) {}

  @Process(CREATE_BACKUP_JOB)
  async handle(job: Job<TBackupJob>): Promise<void> {
    await this.asRequester(job.data, () => this.backups.process(job.data));
  }

  /** A job that dies outright still closes its backup. */
  @OnQueueFailed()
  async onFailed(job: Job<TBackupJob>, error: Error): Promise<void> {
    await this.asRequester(job.data, () =>
      this.backups.fail(job.data.backupId, job.data.userId, error.message),
    );
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async cleanup(): Promise<void> {
    try {
      await this.backups.cleanup();
    } catch (error) {
      this.logger.error(
        `Backup clean-up failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async asRequester(
    data: TBackupJob,
    work: () => Promise<void>,
  ): Promise<void> {
    await RequestContext.run(async () => {
      if (data.tenantId) RequestContext.set("tenantId", data.tenantId);
      if (data.userId) RequestContext.set("userId", data.userId);
      if (data.userLevel !== null) {
        RequestContext.set("userLevel", data.userLevel);
      }
      await work();
    });
  }
}
