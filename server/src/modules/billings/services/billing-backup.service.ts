import { InjectQueue } from "@nestjs/bull";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  EBillingBackupStatus,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBillingBackupListQuery,
  type TCreateBillingBackupData,
} from "@payback-billing/contracts";
import type { Queue } from "bull";
import type { Readable } from "node:stream";
import { RequestContext } from "../../../common/context";
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../../common/file-upload";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BillingBackupEntity, BillingEntity } from "../entities";
import { applyBackupScope } from "./billing-backup-scope";

/** What a backup with the given filters would contain, before creating it. */
export type TBillingBackupPreview = {
  count: number;
  /** Per-currency billing count and summed `amount`. */
  totals: { currency: string; count: number; amount: number }[];
};

export const BILLING_BACKUP_QUERY: EntityQueryConfig = {
  alias: "billingBackup",
  searchable: ["fileName", "message"],
  sortable: ["createdAt", "fileName", "fileSize", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    status: { type: "eq", column: "status" },
    userId: { type: "eq", column: "userId" },
    companyId: { type: "eq", column: "companyId" },
  },
};

/** Create body → the flat filter map stored on the row (`null` when none set). */
function toBackupFilters(
  input: TCreateBillingBackupData,
): Record<string, string> | null {
  const iso = (value: Date | null | undefined) =>
    value ? new Date(value).toISOString() : undefined;
  const [issueFrom, issueTo] = input.issueDate ?? [];
  const [dueFrom, dueTo] = input.dueDate ?? [];
  const entries = Object.entries({
    status: input.status,
    type: input.type,
    billingCurrency: input.billingCurrency,
    issueDateFrom: iso(issueFrom),
    issueDateTo: iso(issueTo),
    dueDateFrom: iso(dueFrom),
    dueDateTo: iso(dueTo),
  }).filter((entry): entry is [string, string] => Boolean(entry[1]));
  return entries.length ? Object.fromEntries(entries) : null;
}

/** Same cap as the old system — deleting is the only way past it. */
const MAX_BACKUPS = 10;

export const BILLING_QUEUE = "billing";
export const CREATE_BILLING_BACKUP_JOB = "create-billing-backup";

@Injectable()
export class BillingBackupService {
  private readonly logger = new Logger(BillingBackupService.name);
  private readonly entity: IBoundEntityService<BillingBackupEntity>;

  constructor(
    private readonly entityService: EntityService,
    @InjectQueue(BILLING_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {
    this.entity = entityService.bind(BillingBackupEntity, BILLING_BACKUP_QUERY);
  }

  list(
    query: TBillingBackupListQuery,
  ): Promise<IPaginatedResponse<BillingBackupEntity>> {
    return this.entity.list(query, { access: [] });
  }

  get(id: string): Promise<BillingBackupEntity> {
    return this.entity.require(id, { access: [], _relations: ["user"] });
  }

  /** Counts the billings a backup with these filters would contain. */
  async preview(input: TCreateBillingBackupData): Promise<TBillingBackupPreview> {
    const rows = await applyBackupScope(
      this.entityService.getRepository(BillingEntity).createQueryBuilder("billing"),
      {
        tenantId: RequestContext.get("tenantId") ?? null,
        userId: input.userId ?? null,
        companyId: input.companyId ?? null,
        filters: toBackupFilters(input),
      },
    )
      .select('billing."billingCurrency"', "currency")
      .addSelect("COUNT(*)", "count")
      .addSelect("COALESCE(SUM(billing.amount), 0)", "amount")
      .groupBy('billing."billingCurrency"')
      .orderBy("count", "DESC")
      .getRawMany<{ currency: string; count: string; amount: string }>();

    const totals = rows.map((row) => ({
      currency: row.currency,
      count: Number(row.count),
      amount: Number(row.amount),
    }));
    return {
      count: totals.reduce((sum, row) => sum + row.count, 0),
      totals,
    };
  }

  /** Creates the PENDING row and hands the heavy work to the billing queue. */
  async create(
    input: TCreateBillingBackupData,
  ): Promise<IMessageResponse & { id: string }> {
    const existing = await this.entity.list({ page: 1, limit: 1 }, { access: [] });
    if (existing.total >= MAX_BACKUPS) {
      throw new BadRequestException(
        `You exceeded the max limit of ${MAX_BACKUPS} backups. Please delete some backups before creating a new one.`,
      );
    }

    const row = await this.entity.create({
      fileName: `backup_${new Date().toISOString().replace(/[:.]/g, "-")}.zip`,
      filePath: "",
      fileSize: 0,
      status: EBillingBackupStatus.PENDING,
      userId: input.userId ?? null,
      companyId: input.companyId ?? null,
      filters: toBackupFilters(input),
    });

    await this.queue.add(
      CREATE_BILLING_BACKUP_JOB,
      {
        backupId: row.id,
        tenantId: RequestContext.get("tenantId") ?? null,
        userId: RequestContext.get("userId") ?? null,
      },
      { attempts: 2, backoff: { type: "exponential", delay: 10_000 } },
    );

    this.logger.log(`Billing backup queued: ${row.id}`);
    return {
      message:
        "Backup creation started. It will be ready for download shortly.",
      id: row.id,
    };
  }

  /** Written by the processor — kept here so the entity binding stays in one place. */
  async markProgress(
    id: string,
    patch: Partial<BillingBackupEntity>,
  ): Promise<void> {
    await this.entity.update(id, patch, undefined, { access: [] });
  }

  async openDownload(
    id: string,
  ): Promise<{ backup: BillingBackupEntity; stream: Readable }> {
    const backup = await this.get(id);
    if (backup.status !== EBillingBackupStatus.COMPLETED || !backup.filePath) {
      throw new NotFoundException("Backup is not ready for download");
    }
    try {
      const stream = await this.storage.getReadStream(backup.filePath);
      return { backup, stream };
    } catch {
      throw new NotFoundException("Backup file not found in storage");
    }
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.hardDelete(
      id,
      {
        beforeDelete: async (backup) => {
          if (!backup.filePath) return;
          try {
            await this.storage.delete(backup.filePath);
          } catch {
            /* file already gone — the row still goes */
          }
        },
      },
      { access: [] },
    );
    return { message: "Backup deleted successfully" };
  }
}
