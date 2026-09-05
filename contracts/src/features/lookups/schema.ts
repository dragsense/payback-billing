import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

/** Shared row shape for lookup catalog tables. */
export const lookupValueSchema = z.object({
  id: z.string().uuid(),
  value: z.string().min(1).max(255),
  isSystem: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createLookupValueSchema = z.object({
  value: z.string().min(1).max(255).trim(),
});

/** Rates accept number or numeric string; stored as string. */
export const createRateSchema = z.object({
  value: z.union([
    z.number(),
    z
      .string()
      .min(1)
      .trim()
      .refine((v) => !Number.isNaN(Number(v)), "Rate must be numeric"),
  ]),
});

export const lookupListQuerySchema = listQuerySchema;
