import type { z } from "zod";
import type {
  inventoryReportFilterSchema,
  inventoryReportQuerySchema,
} from "./schema";

export type TInventoryReportQuery = z.infer<typeof inventoryReportQuerySchema>;
export type TInventoryReportFilter = z.infer<typeof inventoryReportFilterSchema>;
/**
 * What asking for a report file comes back with: download it now, or — for a
 * large one — it has been queued and a notification will carry the link.
 */
export type TRequestReportExportResponse =
  | { mode: "download"; rowCount: number }
  | { mode: "queued"; id: string; rowCount: number; message: string };
