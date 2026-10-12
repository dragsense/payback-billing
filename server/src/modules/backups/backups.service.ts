import { InjectQueue } from "@nestjs/bull";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  BACKUP_RETENTION_DAYS,
  EBackupStatus,
  ENotificationType,
  type EBackupType,
  type IBackup,
  type IBackupPreview,
  type TRequestBackupResponse,
} from "@payback-billing/contracts";
import type { Queue } from "bull";
import type { Readable } from "node:stream";
import { LessThan } from "typeorm";
import { NotificationDispatcher } from "../../common/base";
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
import { BackupRegistry, type TBackupDefinition } from "./backup.registry";
import { BackupEntity } from "./entities/backup.entity";

export const BACKUP_QUEUE = "backups";
export const CREATE_BACKUP_JOB = "create-backup";

/**
 * A backup of up to this many records is made on the request and downloaded
 * straight away. Past it the file is prepared in the background, so nobody
 * waits on a request that may time out — they are notified, with the link.
 */
export const INLINE_BACKUP_ROWS = 5000;

const RETENTION_MS = BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const CONTENT_TYPES = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
} as const;

export const BACKUP_QUERY: EntityQueryConfig = {
  alias: "backup",
  searchable: ["title", "fileName"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: { type: { type: "eq", column: "type" } },
};

export type TBackupJob = {
  backupId: string;
  tenantId: string | null;
  userId: string | null;
  userLevel: number | null;
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * Backups for every module, and the single record kept of each.
 *
 * A business holds one backup per kind. Asking for another replaces it; a
 * download removes it, row and file; and one left alone goes after a week.
 * A small backup is built on the request and handed straight back — a large
 * one is built on the queue and announced by a notification carrying the
 * same download link.
 *
 * Every read goes through the tenant-scoped entity service, so a backup's id
 * only ever resolves inside its own business.
 */
@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);
  private readonly entity: IBoundEntityService<BackupEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly registry: BackupRegistry,
    private readonly dispatcher: NotificationDispatcher,
    @InjectQueue(BACKUP_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {
    this.entity = this.entityService.bind(BackupEntity, BACKUP_QUERY);
  }

  preview(
    type: EBackupType,
    filters: Record<string, unknown>,
  ): Promise<IBackupPreview> {
    const definition = this.registry.require(type);
    return definition.preview(definition.parse?.(filters) ?? filters);
  }

  /** The business's one backup of this kind, if it has one. */
  async current(type: EBackupType): Promise<IBackup | null> {
    const [row] = await this.rowsOf(type);
    return row ? this.toView(row) : null;
  }

  private async rowsOf(type: EBackupType): Promise<BackupEntity[]> {
    const page = await this.entity.list(
      { page: 1, limit: 100, type },
      { access: [] },
    );
    return page.data;
  }

  /**
   * Makes the backup, replacing the one the business already had of this
   * kind. A small one is ready when this returns; a large one is queued.
   */
  async request(
    type: EBackupType,
    rawFilters: Record<string, unknown>,
    options: { alwaysQueue?: boolean } = {},
  ): Promise<TRequestBackupResponse> {
    const definition = this.registry.require(type);
    const filters = definition.parse?.(rawFilters) ?? rawFilters;
    const { count } = await definition.preview(filters);
    if (count === 0) {
      throw new BadRequestException("There is nothing to back up");
    }

    // One per business per kind — the last one goes, file and all.
    for (const previous of await this.rowsOf(type)) await this.destroy(previous);

    const title = definition.title(filters);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const row = await this.entity.create({
      type,
      status: EBackupStatus.PENDING,
      title,
      fileName: `${type}_backup_${stamp}.${definition.extension}`,
      filePath: null,
      fileSize: 0,
      rowCount: count,
      filters,
      message: null,
      completedAt: null,
    });

    if (count <= INLINE_BACKUP_ROWS && !options.alwaysQueue) {
      try {
        await this.build(row, definition);
      } catch (error) {
        await this.destroy(row);
        throw error;
      }
      return {
        mode: "download",
        id: row.id,
        downloadPath: this.downloadPath(definition, row.id),
        rowCount: count,
      };
    }

    const job: TBackupJob = {
      backupId: row.id,
      tenantId: RequestContext.get("tenantId") ?? null,
      userId: RequestContext.get("userId") ?? null,
      userLevel: RequestContext.get("userLevel") ?? null,
    };
    try {
      await this.queue.add(CREATE_BACKUP_JOB, job, { attempts: 1 });
    } catch (error) {
      await this.destroy(row);
      throw error;
    }
    this.logger.log(`Backup queued: ${row.id} (${type}, ${count} rows)`);
    return {
      mode: "queued",
      id: row.id,
      rowCount: count,
      message: `This backup has ${count.toLocaleString()} records, so it is being prepared in the background. You will get a notification with the download link when it is ready. The link works for ${BACKUP_RETENTION_DAYS} days.`,
    };
  }

  /** Builds the file and stores it under the backup's own key. */
  private async build(
    row: BackupEntity,
    definition: TBackupDefinition,
  ): Promise<{ rowCount: number }> {
    await this.mark(row.id, { status: EBackupStatus.PROCESSING });
    const { buffer, rowCount } = await definition.build(row.filters ?? {});
    // The key is never handed out: the file is only reached through the
    // download route, which finds the backup by its row — and the row's
    // tenant is what keeps it inside its own business.
    const key = `backups/${row.type}/${row.id}.${definition.extension}`;
    await this.storage.upload(key, buffer, CONTENT_TYPES[definition.extension]);
    await this.mark(row.id, {
      status: EBackupStatus.COMPLETED,
      filePath: key,
      fileSize: buffer.length,
      rowCount,
      completedAt: new Date(),
    });
    return { rowCount };
  }

  /** On the queue: build a large backup and tell whoever asked for it. */
  async process(job: TBackupJob): Promise<void> {
    const row = await this.entity.get(job.backupId, { access: [] });
    // Replaced by a newer request while it waited.
    if (!row || row.status !== EBackupStatus.PENDING) return;
    const definition = this.registry.require(row.type);

    try {
      const { rowCount } = await this.build(row, definition);
      await this.notify(job.userId, {
        title: `${row.title} is ready`,
        message: `${row.title} — ${rowCount.toLocaleString()} records — is ready to download. The link works for ${BACKUP_RETENTION_DAYS} days, and the file is removed once it has been downloaded.`,
        type: ENotificationType.SUCCESS,
        metadata: {
          event: "backup",
          backupId: row.id,
          backupType: row.type,
          fileName: row.fileName,
          downloadPath: this.downloadPath(definition, row.id),
        },
      });
      this.logger.log(`Backup ${row.id} completed (${rowCount} rows)`);
    } catch (error) {
      await this.fail(row.id, job.userId, errorText(error));
    }
  }

  /** Closes a backup that could not be made, and says so. */
  async fail(id: string, userId: string | null, reason: string): Promise<void> {
    const row = await this.entity.get(id, { access: [] });
    if (!row || row.status === EBackupStatus.COMPLETED) return;
    this.logger.error(`Backup ${id} failed: ${reason}`);
    await this.mark(id, {
      status: EBackupStatus.FAILED,
      message: reason,
      completedAt: new Date(),
    });
    await this.notify(userId, {
      title: `${row.title} could not be prepared`,
      message: `${row.title} could not be prepared: ${reason}`,
      type: ENotificationType.ERROR,
      metadata: { event: "backup_failed", backupId: id, backupType: row.type },
    });
  }

  private async notify(
    userId: string | null,
    input: {
      title: string;
      message: string;
      type: ENotificationType;
      metadata: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.dispatcher
      .notify({
        recipients: [userId],
        includeActor: true,
        entityType: "backup",
        ...input,
      })
      .catch(() => undefined);
  }

  private async mark(id: string, patch: Partial<BackupEntity>): Promise<void> {
    await this.entity.update(id, patch, undefined, { access: [] });
  }

  /**
   * The finished file, to stream. The caller hands it to the response and
   * calls `consume` once it has gone out — a backup is downloaded once.
   */
  async openDownload(
    type: EBackupType,
    id: string,
  ): Promise<{ backup: BackupEntity; stream: Readable; contentType: string }> {
    const backup = await this.entity.require(id, { access: [] });
    if (backup.type !== type) throw new NotFoundException("Backup not found");
    if (backup.status !== EBackupStatus.COMPLETED || !backup.filePath) {
      throw new NotFoundException("This backup is not ready for download yet");
    }
    try {
      return {
        backup,
        stream: await this.storage.getReadStream(backup.filePath),
        contentType:
          CONTENT_TYPES[this.registry.require(type).extension],
      };
    } catch {
      throw new NotFoundException("Backup file not found in storage");
    }
  }

  /** After a download: the backup has served its purpose — row and file go. */
  async consume(backup: BackupEntity): Promise<void> {
    await this.destroy(backup).catch((error: unknown) =>
      this.logger.warn(
        `Could not remove downloaded backup ${backup.id}: ${errorText(error)}`,
      ),
    );
  }

  async remove(type: EBackupType, id: string): Promise<void> {
    const backup = await this.entity.require(id, { access: [] });
    if (backup.type !== type) throw new NotFoundException("Backup not found");
    await this.destroy(backup);
  }

  /** Permanently: the stored file first, then the row. */
  private async destroy(backup: BackupEntity): Promise<void> {
    if (backup.filePath) {
      await this.storage.delete(backup.filePath).catch(() => undefined);
    }
    await this.entityService.getRepository(BackupEntity).delete(backup.id);
  }

  /**
   * Removes every backup older than the retention, downloaded or not, in
   * every business. Run nightly.
   */
  async cleanup(): Promise<number> {
    const stale = await this.entityService.getRepository(BackupEntity).find({
      where: { createdAt: LessThan(new Date(Date.now() - RETENTION_MS)) },
    });
    for (const backup of stale) await this.destroy(backup);
    if (stale.length) {
      this.logger.log(`Backup clean-up: removed ${stale.length} backups`);
    }
    return stale.length;
  }

  private downloadPath(definition: TBackupDefinition, id: string): string {
    return (
      definition.downloadPath?.(id) ??
      `/backups/${definition.type}/${id}/download`
    );
  }

  private toView(row: BackupEntity): IBackup {
    return {
      id: row.id,
      type: row.type,
      status: row.status,
      title: row.title,
      fileName: row.fileName,
      fileSize: Number(row.fileSize) || 0,
      rowCount: row.rowCount,
      message: row.message,
      downloadPath:
        row.status === EBackupStatus.COMPLETED
          ? this.downloadPath(this.registry.require(row.type), row.id)
          : null,
      expiresAt: new Date(new Date(row.createdAt).getTime() + RETENTION_MS),
      createdAt: row.createdAt,
      completedAt: row.completedAt,
    };
  }
}
