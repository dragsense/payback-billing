import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import {
  EDataImportFieldType,
  EDataImportStatus,
  EDataImportType,
} from "./enum";

/** One place a sheet column can go — a column of the module's own table. */
export const dataImportFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  type: z.nativeEnum(EDataImportFieldType),
  required: z.boolean(),
  /** What it accepts, when the label alone does not say. */
  hint: z.string().nullable(),
  /** Shown in the downloadable template's sample row. */
  example: z.string().nullable(),
});

/** A yes/no choice the import is run with, e.g. "update existing products". */
export const dataImportOptionSchema = z.object({
  key: z.string(),
  label: z.string(),
  hint: z.string().nullable(),
  default: z.boolean(),
});

export const dataImportErrorSchema = z.object({
  /** The sheet row, as the spreadsheet numbers it. `null` for the whole file. */
  row: z.number().int().nullable(),
  message: z.string(),
});

export const dataImportSchema = z.object({
  id: z.string().uuid(),
  type: z.nativeEnum(EDataImportType),
  status: z.nativeEnum(EDataImportStatus),
  fileName: z.string(),
  fileSize: z.number(),
  totalRows: z.number().int(),
  processedRows: z.number().int(),
  successCount: z.number().int(),
  failedCount: z.number().int(),
  skippedCount: z.number().int(),
  errors: z.array(dataImportErrorSchema),
  message: z.string().nullable(),
  completedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** `POST /imports/:type/upload` — the stored file, read far enough to map it. */
export const dataImportUploadSchema = z.object({
  import: dataImportSchema,
  fields: z.array(dataImportFieldSchema),
  options: z.array(dataImportOptionSchema),
  /** The sheet's own column headings, in order. */
  headers: z.array(z.string()),
  /** The first few data rows, one cell per heading. */
  sampleRows: z.array(z.array(z.string())),
  /** Field key → the heading it was matched to, where one was found. */
  mapping: z.record(z.string(), z.string().nullable()),
});

/** `POST /imports/:type/:id/start` — where each column goes, and how to run. */
export const startDataImportSchema = z.object({
  mapping: z.record(z.string(), z.string().nullable()),
  options: z.record(z.string(), z.unknown()).optional().default({}),
});

export const dataImportListQuerySchema = querySchema.extend({
  status: z.nativeEnum(EDataImportStatus).optional(),
});
