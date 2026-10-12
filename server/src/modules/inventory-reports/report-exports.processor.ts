import { Process, Processor } from "@nestjs/bull";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { EReportExportStatus } from "@payback-billing/contracts";
import type { Job } from "bull";
import { RequestContext } from "../../common/context";
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../common/file-upload";
import { NotificationsService } from "../notifications";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsService } from "./inventory-reports.service";
import {
  CREATE_REPORT_EXPORT_JOB,
  REPORT_QUEUE,
  ReportExportsService,
  reportExportDownloadPath,
  type TReportExportJob,
} from "./report-exports.service";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Prepares a queued report export: runs the report in full as the user who
 * asked for it, writes the workbook to storage under their business, and
 * tells them — with the link — when it is ready, or that it failed.
 */
@Processor(REPORT_QUEUE)
@Injectable()
export class ReportExportProcessor {
  private readonly logger = new Logger(ReportExportProcessor.name);

  constructor(
    private readonly exports: ReportExportsService,
    private readonly reports: InventoryReportsService,
    private readonly files: InventoryReportExportService,
    private readonly notifications: NotificationsService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  @Process(CREATE_REPORT_EXPORT_JOB)
  async handle(job: Job<TReportExportJob>): Promise<void> {
    const { exportId, tenantId, userId, userLevel } = job.data;

    await RequestContext.run(async () => {
      // The same business and the same person as the request: the tenant
      // scopes every query, and the person's grants decide the cost columns.
      if (tenantId) RequestContext.set("tenantId", tenantId);
      if (userId) RequestContext.set("userId", userId);
      if (userLevel !== null) RequestContext.set("userLevel", userLevel);

      try {
        await this.build(exportId, tenantId, userId);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Report export ${exportId} failed: ${message}`);
        await this.exports.markProgress(exportId, {
          status: EReportExportStatus.FAILED,
          message,
          completedAt: new Date(),
        });
        if (userId) {
          await this.notifications.notifyUser({
            recipientId: userId,
            title: "Report could not be prepared",
            message: `The report you asked for could not be prepared: ${message}`,
            entityType: "report_export",
            metadata: { event: "report_export_failed", reportExportId: exportId },
          });
        }
        throw error;
      }
    });
  }

  private async build(
    exportId: string,
    tenantId: string | null,
    userId: string | null,
  ): Promise<void> {
    const row = await this.exports.get(exportId);
    await this.exports.markProgress(exportId, {
      status: EReportExportStatus.PROCESSING,
    });

    const report = await this.reports.run(row.report, row.query ?? {}, row.group, {
      limit: null,
    });
    const buffer = Buffer.from(
      await this.files.toWorkbook(report).xlsx.writeBuffer(),
    );
    // Under the business's own folder — the key is never handed out; the
    // file is only ever reached through the tenant-checked download route.
    const key = `reports/${tenantId ?? "platform"}/${row.id}.xlsx`;
    await this.storage.upload(key, buffer, XLSX);

    await this.exports.markProgress(exportId, {
      status: EReportExportStatus.COMPLETED,
      filePath: key,
      fileSize: buffer.length,
      rowCount: report.rows.length,
      completedAt: new Date(),
    });

    if (userId) {
      await this.notifications.notifyUser({
        recipientId: userId,
        title: "Your report is ready",
        message: `${row.title} — ${report.rows.length.toLocaleString()} rows — is ready to download.`,
        entityType: "report_export",
        metadata: {
          event: "report_export",
          reportExportId: row.id,
          fileName: row.fileName,
          downloadPath: reportExportDownloadPath(row.group, row.id),
        },
      });
    }
    this.logger.log(`Report export ${exportId} completed (${report.rows.length} rows)`);
  }
}
