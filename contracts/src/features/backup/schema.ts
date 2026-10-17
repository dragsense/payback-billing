import { z } from "zod";
import { timestampSchema } from "../../common/schema";
import { EBackupStatus, EBackupType } from "./enum";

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
