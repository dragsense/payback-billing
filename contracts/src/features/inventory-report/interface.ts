import type { z } from "zod";
import type {
  inventoryReportColumnSchema,
  inventoryReportInfoSchema,
  inventoryReportSchema,
} from "./schema";

export interface IInventoryReport extends z.infer<typeof inventoryReportSchema> {}
export interface IInventoryReportColumn
  extends z.infer<typeof inventoryReportColumnSchema> {}
export interface IInventoryReportInfo
  extends z.infer<typeof inventoryReportInfoSchema> {}
