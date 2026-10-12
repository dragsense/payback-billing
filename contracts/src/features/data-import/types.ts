import type { z } from "zod";
import type {
  dataImportListQuerySchema,
  startDataImportSchema,
} from "./schema";

export type TStartDataImportData = z.infer<typeof startDataImportSchema>;
export type TDataImportListQuery = z.infer<typeof dataImportListQuerySchema>;
