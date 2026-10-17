import type { z } from "zod";
import type { requestBackupSchema } from "./schema";

export type TRequestBackupData = z.infer<typeof requestBackupSchema>;

/**
 * What asking for a backup comes back with: it is ready, download it now —
 * or, for a large one, it is being prepared and a notification will carry
 * the link.
 */
export type TRequestBackupResponse =
  | { mode: "download"; id: string; downloadPath: string; rowCount: number }
  | { mode: "queued"; id: string; rowCount: number; message: string };
