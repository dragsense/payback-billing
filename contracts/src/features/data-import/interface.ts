import type { z } from "zod";
import type {
  dataImportErrorSchema,
  dataImportFieldSchema,
  dataImportOptionSchema,
  dataImportSchema,
  dataImportUploadSchema,
} from "./schema";

export interface IDataImport extends z.infer<typeof dataImportSchema> {}
export interface IDataImportField
  extends z.infer<typeof dataImportFieldSchema> {}
export interface IDataImportOption
  extends z.infer<typeof dataImportOptionSchema> {}
export interface IDataImportError
  extends z.infer<typeof dataImportErrorSchema> {}
export interface IDataImportUpload
  extends z.infer<typeof dataImportUploadSchema> {}
