import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { DataImportsService } from "./data-imports.service";

/**
 * Nightly: imports are short-lived records, and people upload, cancel and
 * re-upload freely — so each night the ones a day old go, with their sheets.
 */
@Injectable()
export class DataImportsCleanup {
  private readonly logger = new Logger(DataImportsCleanup.name);

  constructor(private readonly imports: DataImportsService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async run(): Promise<void> {
    try {
      await this.imports.cleanup();
    } catch (error) {
      this.logger.error(
        `Import clean-up failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
