import { InjectQueue } from "@nestjs/bull";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  DATA_IMPORT_MAX_ROWS,
  EDataImportFieldType,
  EDataImportStatus,
  ENotificationType,
  type EDataImportType,
  type IDataImport,
  type IDataImportError,
  type IDataImportUpload,
  type IPaginatedResponse,
  type TDataImportListQuery,
  type TStartDataImportData,
} from "@payback-billing/contracts";
import type { Queue } from "bull";
import { LessThan } from "typeorm";
import { NotificationDispatcher } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import {
  FileUploadService,
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../common/file-upload";
import type { EntityQueryConfig } from "../../common/query";
import { DataImportRegistry } from "./data-import.registry";
import {
  ImportSkipped,
  type TDataImportDefinition,
  type TImportFieldDef,
  type TImportRow,
} from "./data-import.types";
import { DataImportEntity } from "./entities/data-import.entity";
import { coerce, errorMessage, suggestMapping, toText } from "./lib/coerce";
import { assertImportFile, readSheet, type TSheet } from "./lib/sheet";
import { buildSheet } from "./lib/workbook";

export const DATA_IMPORT_QUEUE = "data-import";
export const PREPARE_DATA_IMPORT_JOB = "prepare-data-import";
export const PROCESS_DATA_IMPORT_BATCH_JOB = "process-data-import-batch";

/** File-manager folder every uploaded sheet sits in until it is cleaned up. */
export const DATA_IMPORT_FOLDER = "imports";
/** Sheet rows per batch job. */
const BATCH_SIZE = 50;
/** Failed and skipped rows kept on the import, with their reasons. */
const ERROR_LIMIT = 100;
/** Data rows shown beside the mapping. */
const SAMPLE_ROWS = 5;
/** How long an import — and its file — is kept after it was last touched. */
const RETENTION_MS = 24 * 60 * 60 * 1000;
/** Never retried: a re-run would write the rows it already got through twice. */
const JOB_OPTIONS = { attempts: 1, removeOnComplete: 100 };

const XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const DATA_IMPORT_QUERY: EntityQueryConfig = {
  alias: "dataImport",
  searchable: ["fileName"],
  sortable: ["createdAt", "completedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    status: { type: "eq", column: "status" },
    type: { type: "eq", column: "type" },
  },
};

export type TDataImportJob = {
  importId: string;
  tenantId: string | null;
  userId: string | null;
  userLevel: number | null;
  /** The batch a batch job runs. */
  index?: number;
};

/** An import that is over, one way or another. */
const FINISHED = [
  EDataImportStatus.COMPLETED,
  EDataImportStatus.FAILED,
  EDataImportStatus.CANCELLED,
];

/**
 * Sheet imports for every module, and the record kept of each.
 *
 * A mapped import is three steps. The upload stores the sheet and reads its
 * headings; the user says which heading feeds which column; the import then
 * runs on the queue in batches, each its own job, with the progress written
 * to the import's row. The module only supplies the columns and how to write
 * one record (`TDataImportDefinition`).
 *
 * The FBR tax import keeps its own fixed-column reader but records itself
 * here too (`createRecord` / `markProgress`), so both kinds are listed,
 * cancelled and cleaned up the same way.
 */
@Injectable()
export class DataImportsService {
  private readonly logger = new Logger(DataImportsService.name);
  private readonly entity: IBoundEntityService<DataImportEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly registry: DataImportRegistry,
    private readonly fileUploads: FileUploadService,
    private readonly dispatcher: NotificationDispatcher,
    @InjectQueue(DATA_IMPORT_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {
    this.entity = this.entityService.bind(DataImportEntity, DATA_IMPORT_QUERY);
  }

  // ── Reads ──────────────────────────────────────────────────────────────

  async list(
    type: EDataImportType,
    query: TDataImportListQuery,
  ): Promise<IPaginatedResponse<IDataImport>> {
    const page = await this.entity.list(
      { ...query, type },
      { access: [] },
    );
    return { ...page, data: page.data.map((row) => this.toView(row)) };
  }

  async get(type: EDataImportType, id: string): Promise<IDataImport> {
    return this.toView(await this.requireRow(type, id));
  }

  /** One import of this business and of this kind — a 404 for anything else. */
  private async requireRow(
    type: EDataImportType,
    id: string,
  ): Promise<DataImportEntity> {
    const row = await this.entity.require(id, { access: [] });
    if (row.type !== type) throw new NotFoundException("Import not found");
    return row;
  }

  // ── Step 1: upload ─────────────────────────────────────────────────────

  /**
   * Stores the sheet and reads its headings, so the user can say where each
   * column goes. Nothing is imported yet.
   */
  async upload(
    type: EDataImportType,
    file: Express.Multer.File | undefined,
  ): Promise<IDataImportUpload> {
    const definition = this.registry.require(type);
    assertImportFile(file);

    const sheet = await readSheet(file.buffer, file.originalname);
    if (!sheet.rows.length) {
      throw new BadRequestException(
        "The file has column headings but no rows under them",
      );
    }
    if (sheet.rows.length > DATA_IMPORT_MAX_ROWS) {
      throw new BadRequestException(
        `The file has ${sheet.rows.length.toLocaleString()} rows — the limit is ${DATA_IMPORT_MAX_ROWS.toLocaleString()}. Split it and import the parts.`,
      );
    }

    const headers = sheet.columns.map((column) => column.name);
    const mapping = suggestMapping(definition.fields, headers);
    const row = await this.createRecord(type, file, {
      status: EDataImportStatus.UPLOADED,
      headers,
      mapping,
      totalRows: sheet.rows.length,
    });

    return {
      import: this.toView(row),
      fields: definition.fields.map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type ?? EDataImportFieldType.TEXT,
        required: Boolean(field.required),
        hint: field.hint ?? null,
        example: field.example ?? null,
      })),
      options: (definition.options ?? []).map((option) => ({
        key: option.key,
        label: option.label,
        hint: option.hint ?? null,
        default: Boolean(option.default),
      })),
      headers,
      sampleRows: sheet.rows
        .slice(0, SAMPLE_ROWS)
        .map((sheetRow) =>
          sheet.columns.map((column) => toText(sheetRow.cells[column.index]) ?? ""),
        ),
      mapping,
    };
  }

  /**
   * Stores an uploaded sheet in the file manager and opens its import row.
   * The row names the file, so whatever becomes of the import, the clean-up
   * finds the file through it.
   */
  async createRecord(
    type: EDataImportType,
    file: Express.Multer.File,
    patch: Partial<DataImportEntity> = {},
  ): Promise<DataImportEntity> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    const userId = RequestContext.get("userId") ?? null;
    const upload = await this.fileUploads.createFile(
      { name: file.originalname, folder: DATA_IMPORT_FOLDER },
      file,
      true,
      userId ? { id: userId, tenantId } : undefined,
    );
    try {
      const row = await this.entity.create({
        type,
        status: EDataImportStatus.PENDING,
        fileId: upload.id,
        fileName: file.originalname,
        fileSize: file.size,
        errors: [],
        ...patch,
      });
      // The caller may need the storage key to read the sheet back.
      row.file = upload;
      return row;
    } catch (error) {
      // No row will ever point at it — do not leave it behind.
      await this.removeFile(upload.id);
      throw error;
    }
  }

  // ── Step 2: start ──────────────────────────────────────────────────────

  /** Takes the mapping, checks it covers what the module needs, and queues. */
  async start(
    type: EDataImportType,
    id: string,
    body: TStartDataImportData,
  ): Promise<IDataImport> {
    const definition = this.registry.require(type);
    const row = await this.requireRow(type, id);
    if (row.status !== EDataImportStatus.UPLOADED) {
      throw new BadRequestException("This import has already been started");
    }

    const headers = row.headers ?? [];
    const mapping: Record<string, string | null> = {};
    for (const field of definition.fields) {
      const header = body.mapping[field.key] ?? null;
      if (header && !headers.includes(header)) {
        throw new BadRequestException(
          `The file has no column named "${header}"`,
        );
      }
      if (!header && field.required) {
        throw new BadRequestException(
          `Choose the column that holds "${field.label}" — it is required`,
        );
      }
      mapping[field.key] = header;
    }

    const options: Record<string, unknown> = { ...body.options };
    await this.entity.update(
      id,
      { mapping, options, status: EDataImportStatus.PENDING },
      undefined,
      { access: [] },
    );
    try {
      await this.queue.add(PREPARE_DATA_IMPORT_JOB, this.job(id), JOB_OPTIONS);
    } catch (error) {
      await this.fail(id, errorMessage(error));
      throw error;
    }
    this.logger.log(`Import ${id} (${type}) queued: ${row.totalRows} rows`);
    return this.get(type, id);
  }

  private job(importId: string, index?: number): TDataImportJob {
    return {
      importId,
      tenantId: RequestContext.get("tenantId") ?? null,
      userId: RequestContext.get("userId") ?? null,
      userLevel: RequestContext.get("userLevel") ?? null,
      ...(index === undefined ? {} : { index }),
    };
  }

  // ── Cancel ─────────────────────────────────────────────────────────────

  /**
   * Stops an import and drops its file. One that is already running stops at
   * the end of the batch it is on — the rows written before then stay.
   */
  async cancel(type: EDataImportType, id: string): Promise<IDataImport> {
    const row = await this.requireRow(type, id);
    if (FINISHED.includes(row.status)) return this.toView(row);

    await this.entity.update(
      id,
      {
        status: EDataImportStatus.CANCELLED,
        message:
          row.processedRows > 0
            ? `Cancelled after ${row.processedRows} of ${row.totalRows} rows.`
            : "Cancelled before anything was imported.",
        completedAt: new Date(),
        fileId: null,
      },
      undefined,
      { access: [] },
    );
    if (row.fileId) await this.removeFile(row.fileId);
    return this.get(type, id);
  }

  // ── Step 3, on the queue ───────────────────────────────────────────────

  /** Checks the sheet is still readable and queues the first batch. */
  async prepare(job: TDataImportJob): Promise<void> {
    const row = await this.entity.get(job.importId, { access: [] });
    if (!row || row.status !== EDataImportStatus.PENDING) return;
    try {
      const sheet = await this.loadSheet(row);
      await this.markProgress(row.id, {
        status: EDataImportStatus.PROCESSING,
        totalRows: sheet.rows.length,
      });
      await this.queue.add(
        PROCESS_DATA_IMPORT_BATCH_JOB,
        { ...job, index: 0 },
        JOB_OPTIONS,
      );
    } catch (error) {
      await this.fail(row.id, errorMessage(error));
    }
  }

  /**
   * Imports one batch of rows, writes the running totals to the import, then
   * queues the next batch — or, after the last, closes the import. A cancel
   * between batches ends the chain here.
   */
  async processBatch(job: TDataImportJob): Promise<void> {
    const row = await this.entity.get(job.importId, { access: [] });
    if (!row || row.status !== EDataImportStatus.PROCESSING) return;
    const index = job.index ?? 0;

    try {
      const definition = this.registry.require(row.type);
      const sheet = await this.loadSheet(row);
      const tally = await this.importBatch(definition, sheet, row, index, job);

      const processedRows = Math.min((index + 1) * BATCH_SIZE, sheet.rows.length);
      await this.markProgress(row.id, {
        processedRows,
        successCount: row.successCount + tally.success,
        failedCount: row.failedCount + tally.failed,
        skippedCount: row.skippedCount + tally.skipped,
        errors: [...row.errors, ...tally.errors].slice(0, ERROR_LIMIT),
      });

      if (processedRows < sheet.rows.length) {
        await this.queue.add(
          PROCESS_DATA_IMPORT_BATCH_JOB,
          { ...job, index: index + 1 },
          JOB_OPTIONS,
        );
      } else {
        await this.finish(row.id, definition.noun);
      }
    } catch (error) {
      // The sheet or the queue is gone — the chain cannot carry on.
      await this.fail(row.id, errorMessage(error));
    }
  }

  private async importBatch(
    definition: TDataImportDefinition,
    sheet: TSheet,
    row: DataImportEntity,
    index: number,
    job: TDataImportJob,
  ) {
    const tally = {
      success: 0,
      failed: 0,
      skipped: 0,
      errors: [] as IDataImportError[],
    };
    // Field key → the sheet column its heading sits in.
    const columns = new Map<string, number>();
    for (const [key, header] of Object.entries(row.mapping ?? {})) {
      const column = sheet.columns.find((item) => item.name === header);
      if (column) columns.set(key, column.index);
    }
    const context = {
      tenantId: job.tenantId,
      userId: job.userId,
      options: row.options ?? {},
    };

    const records = sheet.rows;
    const groupColumn = definition.groupBy
      ? columns.get(definition.groupBy)
      : undefined;
    const groupKey = (position: number) =>
      groupColumn === undefined
        ? null
        : toText(records[position]?.cells[groupColumn]);

    const end = Math.min((index + 1) * BATCH_SIZE, records.length);
    let position = index * BATCH_SIZE;
    // Rows that carry on a record begun in the batch before were imported
    // with it — a record is never split across batches.
    while (
      position > 0 &&
      position < end &&
      groupKey(position) !== null &&
      groupKey(position) === groupKey(position - 1)
    ) {
      position += 1;
    }

    while (position < end) {
      let next = position + 1;
      const key = groupKey(position);
      if (key !== null) {
        while (next < records.length && groupKey(next) === key) next += 1;
      }
      const group = records.slice(position, next);
      try {
        const rows = group.map((sheetRow) =>
          this.mapRow(definition.fields, columns, sheetRow),
        );
        const outcome = await definition.importRecord(rows, context);
        if (outcome === "skipped") tally.skipped += group.length;
        else tally.success += group.length;
      } catch (error) {
        if (error instanceof ImportSkipped) tally.skipped += group.length;
        else tally.failed += group.length;
        tally.errors.push({
          row: group[0].rowNumber,
          message: errorMessage(error),
        });
      }
      position = next;
    }
    return tally;
  }

  /** One sheet row as the module's fields, each cell read as its type. */
  private mapRow(
    fields: TImportFieldDef[],
    columns: Map<string, number>,
    sheetRow: TSheet["rows"][number],
  ): TImportRow {
    const values: Record<string, unknown> = {};
    for (const field of fields) {
      const column = columns.get(field.key);
      const value =
        column === undefined ? null : coerce(field, sheetRow.cells[column]);
      if (field.required && (value === null || value === undefined)) {
        throw new Error(`"${field.label}" is required`);
      }
      values[field.key] = value;
    }
    return { rowNumber: sheetRow.rowNumber, values };
  }

  private async loadSheet(row: DataImportEntity): Promise<TSheet> {
    // Through the import's own link to its file: the import was already
    // found inside its business, so the file needs no second scope check.
    const linked = await this.entityService
      .getRepository(DataImportEntity)
      .findOne({ where: { id: row.id }, relations: { file: true } });
    const path = linked?.file?.path;
    if (!path) throw new Error("The uploaded file is no longer available");
    const stream = await this.storage.getReadStream(path);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return readSheet(Buffer.concat(chunks), row.fileName);
  }

  // ── Outcomes ───────────────────────────────────────────────────────────

  /** Whether an import is still to run or running — not finished, cancelled or gone. */
  async isActive(id: string): Promise<boolean> {
    const row = await this.entity.get(id, { access: [] });
    return row !== null && !FINISHED.includes(row.status);
  }

  /** Undoes `createRecord` for an import that could not even be queued. */
  async discard(id: string): Promise<void> {
    const row = await this.entity.get(id, { access: [] });
    if (!row) return;
    if (row.fileId) await this.removeFile(row.fileId);
    await this.entityService.getRepository(DataImportEntity).delete(id);
  }

  /** Written by the importers as they go. */
  async markProgress(
    id: string,
    patch: Partial<DataImportEntity>,
  ): Promise<void> {
    await this.entity.update(id, patch, undefined, { access: [] });
  }

  /** Closes an import that ran to its end and tells whoever started it. */
  async finish(id: string, noun: string): Promise<void> {
    const row = await this.entity.get(id, { access: [] });
    if (!row || FINISHED.includes(row.status)) return;

    const message = [
      `${row.successCount} imported`,
      row.skippedCount ? `${row.skippedCount} skipped` : null,
      row.failedCount ? `${row.failedCount} failed` : null,
    ]
      .filter(Boolean)
      .join(", ");
    await this.markProgress(id, {
      status: EDataImportStatus.COMPLETED,
      message: `${message}.`,
      completedAt: new Date(),
    });
    await this.notify(row, {
      title: `Import of ${noun} completed`,
      message: `${row.fileName}: ${message}.`,
      type: row.failedCount
        ? ENotificationType.WARNING
        : ENotificationType.SUCCESS,
    });
    this.logger.log(`Import ${id} (${row.type}) completed: ${message}`);
  }

  /** Closes an import that could not run, or could not carry on. */
  async fail(id: string, reason: string): Promise<void> {
    const row = await this.entity.get(id, { access: [] });
    if (!row || FINISHED.includes(row.status)) return;

    await this.markProgress(id, {
      status: EDataImportStatus.FAILED,
      message: reason,
      completedAt: new Date(),
    });
    await this.notify(row, {
      title: "Import failed",
      message: `${row.fileName}: ${reason}`,
      type: ENotificationType.ERROR,
    });
    this.logger.error(`Import ${id} (${row.type}) failed: ${reason}`);
  }

  private async notify(
    row: DataImportEntity,
    input: { title: string; message: string; type: ENotificationType },
  ): Promise<void> {
    await this.dispatcher
      .notify({
        recipients: [row.createdByUserId],
        includeActor: true,
        ...input,
        entityType: "data_import",
        metadata: {
          event: "import",
          importId: row.id,
          importType: row.type,
          fileName: row.fileName,
        },
      })
      .catch(() => undefined);
  }

  // ── Template ────────────────────────────────────────────────────────

  /** A sheet with the module's column headings and one sample row. */
  async template(type: EDataImportType): Promise<Buffer> {
    const definition = this.registry.require(type);
    return buildSheet(definition.noun, definition.fields, [
      Object.fromEntries(
        definition.fields.map((field) => [field.key, field.example ?? ""]),
      ),
    ]);
  }

  get workbookMimeType(): string {
    return XLSX;
  }


  // ── Clean-up ───────────────────────────────────────────────────────────

  /**
   * Removes every import nothing has touched for a day — finished, failed,
   * cancelled, or uploaded and never started — along with its stored sheet.
   * Runs across all businesses, from the nightly job.
   */
  async cleanup(): Promise<number> {
    const repository = this.entityService.getRepository(DataImportEntity);
    const stale = await repository.find({
      where: { updatedAt: LessThan(new Date(Date.now() - RETENTION_MS)) },
      select: ["id", "fileId"],
    });
    for (const row of stale) {
      if (row.fileId) await this.removeFile(row.fileId);
      await repository.delete(row.id);
    }
    if (stale.length) {
      this.logger.log(`Import clean-up: removed ${stale.length} imports`);
    }
    return stale.length;
  }

  /** Deletes a stored sheet — its file-manager row and the copy. Never throws. */
  async removeFile(fileId: string): Promise<void> {
    await this.fileUploads
      .deleteFile(fileId, { unscoped: true, allowSystemFolder: true })
      .catch((error: unknown) =>
        this.logger.warn(
          `Could not delete import file ${fileId}: ${errorMessage(error)}`,
        ),
      );
  }

  private toView(row: DataImportEntity): IDataImport {
    return {
      id: row.id,
      type: row.type,
      status: row.status,
      fileName: row.fileName,
      fileSize: Number(row.fileSize) || 0,
      totalRows: row.totalRows,
      processedRows: row.processedRows,
      successCount: row.successCount,
      failedCount: row.failedCount,
      skippedCount: row.skippedCount,
      errors: row.errors ?? [],
      message: row.message,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
