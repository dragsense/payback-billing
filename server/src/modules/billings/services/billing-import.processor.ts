import { OnQueueFailed, Process, Processor } from "@nestjs/bull";
import { Injectable } from "@nestjs/common";
import type { Job } from "bull";
import { BaseBusinessService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { BILLING_QUEUE } from "./billing-backup.service";
import {
  type BillingImportBatchJobData,
  type BillingImportJobData,
  BillingImportService,
  PREPARE_BILLING_IMPORT_JOB,
  PROCESS_BILLING_IMPORT_BATCH_JOB,
} from "./billing-import.service";

/**
 * Runs the billing import off the request: one job splits the uploaded sheet
 * into batches, then one job per batch imports its rows.
 */
@Processor(BILLING_QUEUE)
@Injectable()
export class BillingImportProcessor {
  constructor(
    private readonly imports: BillingImportService,
    private readonly businesses: BaseBusinessService,
  ) {}

  @Process(PREPARE_BILLING_IMPORT_JOB)
  async handlePrepare(job: Job<BillingImportJobData>): Promise<void> {
    await this.asUploader(job.data, () => this.imports.prepare(job.data));
  }

  @Process(PROCESS_BILLING_IMPORT_BATCH_JOB)
  async handleBatch(job: Job<BillingImportBatchJobData>): Promise<void> {
    await this.asUploader(job.data, () => this.imports.processBatch(job.data));
  }

  /**
   * The last line of defence: an import job that fails outright, for any
   * reason, still closes its import — the workbook then goes with the row at
   * the next clean-up. The queue is shared, so only the import's own jobs are
   * acted on.
   */
  @OnQueueFailed()
  async onFailed(job: Job<BillingImportJobData>, error: Error): Promise<void> {
    if (
      job.name !== PREPARE_BILLING_IMPORT_JOB &&
      job.name !== PROCESS_BILLING_IMPORT_BATCH_JOB
    ) {
      return;
    }
    await this.asUploader(job.data, () =>
      this.imports.abandon(job.data.importId, error.message),
    );
  }

  /** The job acts as the user who uploaded the file, in their tenant. */
  private async asUploader(
    data: BillingImportJobData,
    work: () => Promise<void>,
  ): Promise<void> {
    // The business too, as a request has it: settings (currency, invoice
    // defaults) are kept against the business, not the tenant.
    const business = data.tenantId
      ? await this.businesses.findByTenantId(data.tenantId)
      : null;
    await RequestContext.run(async () => {
      if (data.tenantId) RequestContext.set("tenantId", data.tenantId);
      if (business) RequestContext.set("businessId", business.id);
      if (data.userId) RequestContext.set("userId", data.userId);
      if (data.userLevel !== null) {
        RequestContext.set("userLevel", data.userLevel);
      }
      await work();
    });
  }
}
