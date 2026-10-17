import type { z } from "zod";
import type { backupPreviewSchema, backupSchema } from "./schema";

export interface IBackup extends z.infer<typeof backupSchema> {}
export interface IBackupPreview extends z.infer<typeof backupPreviewSchema> {}
