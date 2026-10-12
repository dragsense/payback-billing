import { z } from "zod";
import { timestampSchema } from "../../common/schema";

/** What a backup holds. Stored on `backups.type`; also its URL segment. */
export enum EBackupType {
  BILLINGS = "billings",
  PRODUCTS = "products",
  SUPPLIERS = "suppliers",
  CLIENTS = "clients",
  /** A large report from the stock and purchasing reports page. */
  INVENTORY_REPORTS = "inventory_reports",
  SALES_REPORTS = "sales_reports",
  STAFF_REPORTS = "staff_reports",
}

export enum EBackupStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

/** A backup nobody downloaded is removed after this many days. */
export const BACKUP_RETENTION_DAYS = 7;

/**
 * A business holds one backup of each kind: asking for a new one replaces it,
 * and downloading it removes it — the row and the file.
 */
export const backupSchema = z.object({
  id: z.string().uuid(),
  type: z.nativeEnum(EBackupType),
  status: z.nativeEnum(EBackupStatus),
  title: z.string(),
  fileName: z.string(),
  fileSize: z.number(),
  rowCount: z.number(),
  message: z.string().nullable(),
  /** Under the API root; `null` until the file is ready. */
  downloadPath: z.string().nullable(),
  /** When it is removed if nobody downloads it first. */
  expiresAt: timestampSchema,
  createdAt: timestampSchema,
  completedAt: timestampSchema.nullable(),
});

/** What a backup with these filters would hold, before it is made. */
export const backupPreviewSchema = z.object({
  count: z.number().int().nonnegative(),
  /** Billings only: the count and sum per currency. */
  totals: z
    .array(
      z.object({
        currency: z.string(),
        count: z.number(),
        amount: z.number(),
      }),
    )
    .optional(),
});

/** `POST /backups/:type` and `/backups/:type/preview` — the module's own filters. */
export const requestBackupSchema = z.object({
  filters: z.record(z.string(), z.unknown()).optional().default({}),
});

export interface IBackup extends z.infer<typeof backupSchema> {}
export interface IBackupPreview extends z.infer<typeof backupPreviewSchema> {}
export type TRequestBackupData = z.infer<typeof requestBackupSchema>;

/**
 * What asking for a backup comes back with: it is ready, download it now —
 * or, for a large one, it is being prepared and a notification will carry
 * the link.
 */
export type TRequestBackupResponse =
  | { mode: "download"; id: string; downloadPath: string; rowCount: number }
  | { mode: "queued"; id: string; rowCount: number; message: string };
