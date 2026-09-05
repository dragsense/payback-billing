import { z } from "zod";
import {
  listQuerySchema,
} from "../../common/schema.js";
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
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const fileListQuerySchema = listQuerySchema.extend({
  type: z.nativeEnum(EFileType).optional(),
  folder: z.string().optional(),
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
