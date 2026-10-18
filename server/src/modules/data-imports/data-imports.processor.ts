import { OnQueueFailed, Process, Processor } from "@nestjs/bull";
import { Injectable } from "@nestjs/common";
import type { Job } from "bull";
import { BaseBusinessService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  DATA_IMPORT_QUEUE,
  DataImportsService,
  PREPARE_DATA_IMPORT_JOB,
  PROCESS_DATA_IMPORT_BATCH_JOB,
  type TDataImportJob,
} from "./data-imports.service";

/**
 * Runs a mapped import off the request: one job checks the sheet, then one
 * job per batch imports its rows, each queueing the next.
 */
@Processor(DATA_IMPORT_QUEUE)
@Injectable()
export class DataImportsProcessor {
  constructor(
    private readonly imports: DataImportsService,
    private readonly businesses: BaseBusinessService,
  ) {}

  @Process(PREPARE_DATA_IMPORT_JOB)
  async handlePrepare(job: Job<TDataImportJob>): Promise<void> {
    await this.asUploader(job.data, () => this.imports.prepare(job.data));
  }

  @Process(PROCESS_DATA_IMPORT_BATCH_JOB)
  async handleBatch(job: Job<TDataImportJob>): Promise<void> {
    await this.asUploader(job.data, () => this.imports.processBatch(job.data));
  }

  /** A job that dies outright still closes its import, so it never hangs. */
  @OnQueueFailed()
  async onFailed(job: Job<TDataImportJob>, error: Error): Promise<void> {
    await this.asUploader(job.data, () =>
      this.imports.fail(job.data.importId, error.message),
    );
  }

  /** The job acts as the user who uploaded the file, in their business. */
  private async asUploader(
    data: TDataImportJob,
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
