import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { EFileType } from "./enum.js";

export const createFileUploadSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  folder: z.string().min(1).max(80).optional(),
  type: z.nativeEnum(EFileType).optional(),
  /** External URL when no multipart file is sent. */
  url: z.string().url().optional(),
});

export const updateFileUploadSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  type: z.nativeEnum(EFileType).optional(),
});

export const fileUploadSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  originalName: z.string(),
  mimeType: z.string(),
  type: z.nativeEnum(EFileType),
  size: z.number().int().nonnegative(),
  folder: z.string(),
  path: z.string().nullable(),
  url: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** File list filters — kind, folder and upload window. */
export const fileListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "File or folder name",
    order: 1,
  }),
  type: field(z.nativeEnum(EFileType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 2,
  }),
  folder: field(z.string().optional(), {
    type: "text",
    label: "Folder",
    filter: "eqi",
    order: 3,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Uploaded",
    filter: "between",
    order: 4,
  }),
});

export const fileFolderSummarySchema = z.object({
  folder: z.string(),
  count: z.number().int().nonnegative(),
  isSystem: z.boolean(),
});

/** GET /files response. */
export const paginatedFileUploadsSchema = z.object({
  data: z.array(fileUploadSchema),
  meta: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});
