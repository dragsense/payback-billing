import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBackupType,
  EReportGroup,
  type EInventoryReport,
  type TInventoryReportQuery,
  type TRequestReportExportResponse,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { BackupRegistry, BackupsService, sendBackup } from "../backups";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsService } from "./inventory-reports.service";

/**
 * A report up to this many rows is downloaded straight away. Past it the file
 * is prepared in the background, so nobody waits on a request that may time
 * out — they are told, and notified when it is ready.
 */
export const INLINE_EXPORT_ROWS = 5000;

/** Each reports page keeps its one large export as its own kind of backup. */
const BACKUP_TYPE: Record<EReportGroup, EBackupType> = {
  [EReportGroup.INVENTORY]: EBackupType.INVENTORY_REPORTS,
  [EReportGroup.SALES]: EBackupType.SALES_REPORTS,
  [EReportGroup.STAFF]: EBackupType.STAFF_REPORTS,
};

/** What a report backup is asked for with — stored on its row. */
type TReportFilters = { report: EInventoryReport; query: TInventoryReportQuery };

/** The download path a finished export is reached at, under the API root. */
export const reportExportDownloadPath = (group: EReportGroup, id: string) =>
  `/${group}-reports/exports/${id}/download`;

/**
 * Report files too large to hand back at once.
 *
 * They are backups like any other (`BackupsService`): one per business per
 * reports page — a new one replaces the last — built in the background as
 * the user who asked, announced by a notification with the link, removed once
 * downloaded and, if nobody downloads it, after a week. The file is served
 * from the reports page's own path, so that page's permission guards it.
 */
@Injectable()
export class ReportExportsService implements OnModuleInit {
  constructor(
    private readonly reports: InventoryReportsService,
    private readonly files: InventoryReportExportService,
    private readonly registry: BackupRegistry,
    private readonly backups: BackupsService,
  ) {}

  onModuleInit(): void {
    for (const group of Object.values(EReportGroup)) {
      this.registry.register({
        type: BACKUP_TYPE[group],
        extension: "xlsx",
        title: (filters) =>
          `${String((filters as TReportFilters).report).replace(/[-_]/g, " ")} report`,
        preview: async (filters) => {
          const { report, query } = filters as TReportFilters;
          // Also checks the report belongs to this page and the reader may see it.
          const { rowCount } = await this.reports.count(report, query, group);
          return { count: rowCount };
        },
        build: async (filters) => {
          const { report, query } = filters as TReportFilters;
          const data = await this.reports.run(report, query ?? {}, group, {
            limit: null,
          });
          return {
            buffer: Buffer.from(
              await this.files.toWorkbook(data).xlsx.writeBuffer(),
            ),
            rowCount: data.rows.length,
          };
        },
        downloadPath: (id) => reportExportDownloadPath(group, id),
      });
    }
  }

  /**
   * Asks for a report as a file. A small one comes back as "download it now";
   * a large one is queued, and the answer says so.
   */
  async request(
    group: EReportGroup,
    report: EInventoryReport,
    query: TInventoryReportQuery,
  ): Promise<TRequestReportExportResponse> {
    const { rowCount } = await this.reports.count(report, query, group);
    if (rowCount <= INLINE_EXPORT_ROWS) return { mode: "download", rowCount };

    const answer = await this.backups.request(
      BACKUP_TYPE[group],
      { report, query },
      { alwaysQueue: true },
    );
    return {
      mode: "queued",
      id: answer.id,
      rowCount,
      message:
        answer.mode === "queued"
          ? answer.message.replace("This backup", "This report")
          : "",
    };
  }

  /** Streams a finished export, then removes it — it is downloaded once. */
  download(group: EReportGroup, id: string, res: Response): Promise<void> {
    return sendBackup(this.backups, BACKUP_TYPE[group], id, res);
  }
}
