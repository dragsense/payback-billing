import { InjectQueue } from "@nestjs/bull";
import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  EReportExportStatus,
  type EInventoryReport,
  type EReportGroup,
  type IReportExport,
  type TInventoryReportQuery,
  type TRequestReportExportResponse,
} from "@payback-billing/contracts";
import type { Queue } from "bull";
import type { Readable } from "node:stream";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../common/file-upload";
import type { EntityQueryConfig } from "../../common/query";
import { ReportExportEntity } from "./entities/report-export.entity";
import { InventoryReportsService } from "./inventory-reports.service";

export const REPORT_QUEUE = "reports";
export const CREATE_REPORT_EXPORT_JOB = "create-report-export";

/**
 * A report up to this many rows is downloaded straight away. Past it the file
 * is prepared in the background, so nobody waits on a request that may time
 * out — they are told, and notified when it is ready.
 */
export const INLINE_EXPORT_ROWS = 5000;

export const REPORT_EXPORT_QUERY: EntityQueryConfig = {
  alias: "reportExport",
  searchable: ["title", "fileName"],
  sortable: ["createdAt", "completedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {},
};

export type TReportExportJob = {
  exportId: string;
  tenantId: string | null;
  userId: string | null;
  userLevel: number | null;
};

/** The download path a finished export is reached at, under the API root. */
export const reportExportDownloadPath = (group: EReportGroup, id: string) =>
  `/${group}-reports/exports/${id}/download`;

/**
 * Report files prepared in the background.
 *
 * Every row carries the tenant it was asked for in, and every read goes
 * through the tenant-scoped entity service — so an export's id is only ever
 * resolved inside its own business. Another business asking for the same id
 * gets a 404, never the file.
 */
@Injectable()
export class ReportExportsService {
  private readonly logger = new Logger(ReportExportsService.name);
  private readonly entity: IBoundEntityService<ReportExportEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly reports: InventoryReportsService,
    @InjectQueue(REPORT_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {
    this.entity = this.entityService.bind(
      ReportExportEntity,
      REPORT_EXPORT_QUERY,
    );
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
    // Also checks the report belongs to this page and the reader may see it.
    const { rowCount, title } = await this.reports.count(report, query, group);
    if (rowCount <= INLINE_EXPORT_ROWS) return { mode: "download", rowCount };

    const row = await this.entity.create({
      group,
      report,
      title,
      query,
      status: EReportExportStatus.PENDING,
      fileName: `${report}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      filePath: null,
      fileSize: 0,
      rowCount,
      message: null,
      completedAt: null,
    });
    const job: TReportExportJob = {
      exportId: row.id,
      tenantId: RequestContext.get("tenantId") ?? null,
      userId: RequestContext.get("userId") ?? null,
      userLevel: RequestContext.get("userLevel") ?? null,
    };
    await this.queue.add(CREATE_REPORT_EXPORT_JOB, job, {
      attempts: 2,
      backoff: { type: "exponential", delay: 10_000 },
    });

    this.logger.log(`Report export queued: ${row.id} (${report}, ${rowCount} rows)`);
    return {
      mode: "queued",
      id: row.id,
      rowCount,
      message: `This report has ${rowCount.toLocaleString()} rows, so it is being prepared in the background. You will get a notification with the download link when it is ready.`,
    };
  }

  /** The signed-in user's own exports on one reports page, newest first. */
  async list(group: EReportGroup): Promise<IReportExport[]> {
    const userId = RequestContext.get("userId");
    const page = await this.entity.list(
      { page: 1, limit: 20 },
      {
        access: [
          { type: "eq", column: "group", value: group },
          ...(userId
            ? [{ type: "eq" as const, column: "createdByUserId", value: userId }]
            : []),
        ],
      },
    );
    return page.data.map((row) => this.toView(row));
  }

  /**
   * One export of this business on this reports page — a 404 for any other
   * business's id, and for an id from another page (its permission differs).
   */
  async get(id: string, group?: EReportGroup): Promise<ReportExportEntity> {
    const row = await this.entity.require(id, { access: [] });
    if (group && row.group !== group) {
      throw new NotFoundException("Report export not found");
    }
    return row;
  }

  /** Written by the processor. */
  async markProgress(
    id: string,
    patch: Partial<ReportExportEntity>,
  ): Promise<void> {
    await this.entity.update(id, patch, undefined, { access: [] });
  }

  async openDownload(
    id: string,
    group: EReportGroup,
  ): Promise<{ export: ReportExportEntity; stream: Readable }> {
    const row = await this.get(id, group);
    if (row.status !== EReportExportStatus.COMPLETED || !row.filePath) {
      throw new NotFoundException("This report is not ready for download yet");
    }
    try {
      return { export: row, stream: await this.storage.getReadStream(row.filePath) };
    } catch {
      throw new NotFoundException("Report file not found in storage");
    }
  }

  private toView(row: ReportExportEntity): IReportExport {
    return {
      id: row.id,
      group: row.group,
      report: row.report,
      title: row.title,
      status: row.status,
      fileName: row.fileName,
      fileSize: row.fileSize,
      rowCount: row.rowCount,
      message: row.message,
      downloadPath:
        row.status === EReportExportStatus.COMPLETED
          ? reportExportDownloadPath(row.group, row.id)
          : null,
      createdAt: row.createdAt,
      completedAt: row.completedAt,
    };
  }
}
